package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"math"
	"sort"
	"strings"
	"sync"
	"time"

	"zev-go/modules/storage/dto"
	"zev-go/modules/storage/entity"
	"zev-go/pkg/datascope"
	"zev-go/pkg/storage"

	"gorm.io/gorm"
)

const (
	defaultChunkSizeBytes int64 = 5 * 1024 * 1024
	minChunkSizeBytes     int64 = 5 * 1024 * 1024
	maxChunkSizeBytes     int64 = 100 * 1024 * 1024
	maxMultipartParts     int64 = 10000
	uploadTaskTTL               = 24 * time.Hour
)

// UploadService 负责大文件分片初始化、断点续传状态机、S3 预签名分发与本地分片合并
type UploadService struct {
	db        *gorm.DB
	configSvc *ConfigService
	fileSvc   *FileService
	taskMu    sync.Mutex
}

func NewUploadService(db *gorm.DB, configSvc *ConfigService, fileSvc *FileService) *UploadService {
	return &UploadService{
		db:        db,
		configSvc: configSvc,
		fileSvc:   fileSvc,
	}
}

func (s *UploadService) Init(ctx context.Context, req dto.UploadInitReq, baseURL string, scope *datascope.Scope) (*dto.UploadInitRes, error) {
	cfg, drv, err := s.configSvc.ResolveActiveForWrite(req.ConfigID)
	if err != nil {
		return nil, err
	}
	ext, err := ValidateUploadPolicy(cfg, req.FileName, req.FileSize)
	if err != nil {
		return nil, err
	}
	if err := s.fileSvc.validateFolderAccess(req.FolderID, scope); err != nil {
		return nil, err
	}

	mimeType := DetectMimeType(nil, ext, req.MimeType)
	shaHex := strings.ToLower(strings.TrimSpace(req.FileSHA256))

	// 1. 优先尝试哈希秒传
	if shaHex != "" {
		if matched, err := s.fileSvc.tryInstantMatch(ctx, cfg, drv, shaHex, req.FileSize, req.FileName, ext, mimeType, req.FolderID, req.Visibility, req.BizType, req.BizID, scope); err == nil && matched != nil {
			res := s.fileSvc.enrichFileRes(ctx, matched, baseURL)
			return &dto.UploadInitRes{
				InstantMatched: true,
				InstantFile:    &res,
				UploadedParts:  []dto.UploadedPartInfo{},
			}, nil
		}
	}

	uploadMode := "s3_presign"
	if cfg.Driver == storage.DriverLocal {
		uploadMode = "local_backend"
	}

	// 2. 检查同用户同渠道同哈希未过期的上传任务，实现跨刷新断点续传
	var userID uint
	var deptID uint
	if scope != nil {
		userID = scope.UserID
		deptID = scope.DeptID
	}
	if shaHex != "" {
		var existing entity.StorageUploadTask
		err := s.db.Where(
			"created_by = ? AND config_id = ? AND file_sha256 = ? AND file_size = ? AND status = ? AND expires_at > ?",
			userID, cfg.ID, shaHex, req.FileSize, "uploading", time.Now(),
		).Order("id DESC").First(&existing).Error
		if err == nil {
			return &dto.UploadInitRes{
				TaskUUID:      existing.TaskUUID,
				UploadMode:    uploadMode,
				ChunkSize:     existing.ChunkSize,
				TotalParts:    existing.TotalParts,
				UploadedParts: decodeUploadedParts(existing.UploadedParts),
				Resumed:       true,
			}, nil
		}
	}

	chunkSize := chooseChunkSize(req.FileSize, req.ChunkSize)
	totalParts := int(math.Ceil(float64(req.FileSize) / float64(chunkSize)))
	if totalParts < 1 {
		totalParts = 1
	}

	objectKey := BuildObjectKey(cfg.PathPrefix, ext)
	uploadID, err := drv.InitMultipart(ctx, objectKey, mimeType)
	if err != nil {
		return nil, fmt.Errorf("初始化分片上传失败: %w", err)
	}

	vis := strings.TrimSpace(req.Visibility)
	if vis == "" {
		vis = "private"
	}
	task := entity.StorageUploadTask{
		TaskUUID:      randomHex(16),
		ConfigID:      cfg.ID,
		FolderID:      req.FolderID,
		UploadID:      uploadID,
		ObjectKey:     objectKey,
		FileName:      req.FileName,
		FileSize:      req.FileSize,
		MimeType:      mimeType,
		FileSHA256:    shaHex,
		ChunkSize:     chunkSize,
		TotalParts:    totalParts,
		UploadedParts: "[]",
		Visibility:    vis,
		BizType:       strings.TrimSpace(req.BizType),
		BizID:         strings.TrimSpace(req.BizID),
		Status:        "uploading",
		ExpiresAt:     time.Now().Add(uploadTaskTTL),
		DeptID:        deptID,
		CreatedBy:     userID,
	}
	if err := s.db.Create(&task).Error; err != nil {
		_ = drv.AbortMultipart(ctx, objectKey, uploadID)
		return nil, err
	}

	return &dto.UploadInitRes{
		TaskUUID:      task.TaskUUID,
		UploadMode:    uploadMode,
		ChunkSize:     task.ChunkSize,
		TotalParts:    task.TotalParts,
		UploadedParts: []dto.UploadedPartInfo{},
		Resumed:       false,
	}, nil
}

func (s *UploadService) GetPartURLs(ctx context.Context, req dto.UploadPartURLsReq, scope *datascope.Scope) (*dto.UploadPartURLsRes, error) {
	task, err := s.loadOwnedTask(req.TaskUUID, scope)
	if err != nil {
		return nil, err
	}
	cfg, drv, err := s.configSvc.ResolveByIDForRead(task.ConfigID)
	if err != nil {
		return nil, err
	}

	items := make([]dto.UploadPartURLItem, 0, len(req.PartNumbers))
	if cfg.Driver == storage.DriverLocal {
		for _, pn := range req.PartNumbers {
			if pn <= 0 || int(pn) > task.TotalParts {
				return nil, fmt.Errorf("分片号 %d 超出范围", pn)
			}
			items = append(items, dto.UploadPartURLItem{
				PartNumber: pn,
				URL:        fmt.Sprintf("/api/storage/upload/part/%s/%d", task.TaskUUID, pn),
			})
		}
		return &dto.UploadPartURLsRes{
			UploadMode: "local_backend",
			Parts:      items,
		}, nil
	}

	for _, pn := range req.PartNumbers {
		if pn <= 0 || int(pn) > task.TotalParts {
			return nil, fmt.Errorf("分片号 %d 超出范围", pn)
		}
		signedURL, err := drv.PresignUploadPart(ctx, task.ObjectKey, task.UploadID, pn, 30*time.Minute)
		if err != nil {
			return nil, err
		}
		items = append(items, dto.UploadPartURLItem{
			PartNumber: pn,
			URL:        signedURL,
		})
	}
	return &dto.UploadPartURLsRes{
		UploadMode: "s3_presign",
		Parts:      items,
	}, nil
}

func (s *UploadService) UploadLocalPart(ctx context.Context, taskUUID string, partNumber int32, r io.Reader, size int64, scope *datascope.Scope) (*dto.UploadedPartInfo, error) {
	task, err := s.loadOwnedTask(taskUUID, scope)
	if err != nil {
		return nil, err
	}
	if partNumber <= 0 || int(partNumber) > task.TotalParts {
		return nil, fmt.Errorf("分片号 %d 超出范围 [1, %d]", partNumber, task.TotalParts)
	}
	cfg, drv, err := s.configSvc.ResolveByIDForRead(task.ConfigID)
	if err != nil {
		return nil, err
	}
	if cfg.Driver != storage.DriverLocal {
		return nil, errors.New("当前任务为 S3 直传模式，请勿上传到后端分片接口")
	}

	etag, err := drv.UploadPart(ctx, task.ObjectKey, task.UploadID, partNumber, r, size)
	if err != nil {
		return nil, err
	}
	info := dto.UploadedPartInfo{
		PartNumber: partNumber,
		ETag:       etag,
		Size:       size,
	}
	if err := s.upsertUploadedPart(task.ID, info); err != nil {
		return nil, err
	}
	return &info, nil
}

func (s *UploadService) ReportPart(req dto.UploadReportPartReq, scope *datascope.Scope) error {
	task, err := s.loadOwnedTask(req.TaskUUID, scope)
	if err != nil {
		return err
	}
	if int(req.PartNumber) > task.TotalParts {
		return fmt.Errorf("分片号 %d 超出总分片数 %d", req.PartNumber, task.TotalParts)
	}
	return s.upsertUploadedPart(task.ID, dto.UploadedPartInfo{
		PartNumber: req.PartNumber,
		ETag:       strings.Trim(strings.TrimSpace(req.ETag), `"`),
		Size:       req.Size,
	})
}

func (s *UploadService) Complete(ctx context.Context, req dto.UploadCompleteReq, baseURL string, scope *datascope.Scope) (*dto.FileRes, error) {
	task, err := s.loadOwnedTask(req.TaskUUID, scope)
	if err != nil {
		return nil, err
	}
	cfg, drv, err := s.configSvc.ResolveByIDForRead(task.ConfigID)
	if err != nil {
		return nil, err
	}

	mergedMap := make(map[int32]dto.UploadedPartInfo)
	for _, p := range decodeUploadedParts(task.UploadedParts) {
		if p.PartNumber > 0 && p.ETag != "" {
			mergedMap[p.PartNumber] = p
		}
	}
	for _, p := range req.Parts {
		if p.PartNumber > 0 && strings.TrimSpace(p.ETag) != "" {
			mergedMap[p.PartNumber] = dto.UploadedPartInfo{
				PartNumber: p.PartNumber,
				ETag:       strings.Trim(strings.TrimSpace(p.ETag), `"`),
				Size:       p.Size,
			}
		}
	}

	completed := make([]storage.CompletedPart, 0, task.TotalParts)
	for pn := int32(1); int(pn) <= task.TotalParts; pn++ {
		item, ok := mergedMap[pn]
		if !ok || item.ETag == "" {
			return nil, fmt.Errorf("缺少第 %d/%d 个分片或 ETag，请继续上传后重试", pn, task.TotalParts)
		}
		completed = append(completed, storage.CompletedPart{
			PartNumber: pn,
			ETag:       item.ETag,
		})
	}

	objInfo, err := drv.CompleteMultipart(ctx, task.ObjectKey, task.UploadID, completed)
	if err != nil {
		return nil, err
	}
	finalSize := task.FileSize
	if objInfo != nil && objInfo.Size > 0 {
		finalSize = objInfo.Size
	}

	ext := strings.ToLower(strings.TrimSpace(getExt(task.FileName)))
	var created entity.StorageFile
	err = s.db.Transaction(func(tx *gorm.DB) error {
		created = entity.StorageFile{
			FolderID:   task.FolderID,
			ConfigID:   cfg.ID,
			Name:       task.FileName,
			Ext:        ext,
			MimeType:   task.MimeType,
			Category:   DetectCategory(ext, task.MimeType),
			Size:       finalSize,
			SHA256:     task.FileSHA256,
			Bucket:     cfg.Bucket,
			ObjectKey:  task.ObjectKey,
			Visibility: task.Visibility,
			BizType:    task.BizType,
			BizID:      task.BizID,
			DeptID:     task.DeptID,
			CreatedBy:  task.CreatedBy,
		}
		if err := tx.Create(&created).Error; err != nil {
			return err
		}
		return tx.Model(&task).Update("status", "completed").Error
	})
	if err != nil {
		return nil, err
	}
	res := s.fileSvc.enrichFileRes(ctx, &created, baseURL)
	return &res, nil
}

func (s *UploadService) Abort(ctx context.Context, req dto.UploadAbortReq, scope *datascope.Scope) error {
	task, err := s.loadOwnedTask(req.TaskUUID, scope)
	if err != nil {
		return err
	}
	if _, drv, drvErr := s.configSvc.ResolveByIDForRead(task.ConfigID); drvErr == nil {
		_ = drv.AbortMultipart(ctx, task.ObjectKey, task.UploadID)
	}
	return s.db.Model(&task).Update("status", "aborted").Error
}

// StartCleanupLoop 启动定时清理协程，回收超时未完成的孤儿分片上传任务
func (s *UploadService) StartCleanupLoop(ctx context.Context) {
	ticker := time.NewTicker(30 * time.Minute)
	go func() {
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				s.cleanupExpiredTasks(ctx)
			}
		}
	}()
}

func (s *UploadService) cleanupExpiredTasks(ctx context.Context) {
	var expired []entity.StorageUploadTask
	if err := s.db.Where("status = ? AND expires_at < ?", "uploading", time.Now()).
		Limit(50).
		Find(&expired).Error; err != nil {
		return
	}
	for _, task := range expired {
		if _, drv, err := s.configSvc.ResolveByIDForRead(task.ConfigID); err == nil {
			_ = drv.AbortMultipart(ctx, task.ObjectKey, task.UploadID)
		}
		if err := s.db.Model(&task).Update("status", "expired").Error; err != nil {
			slog.Warn("更新过期分片上传任务状态失败", "task_uuid", task.TaskUUID, "err", err)
		}
	}
}

func (s *UploadService) loadOwnedTask(taskUUID string, scope *datascope.Scope) (*entity.StorageUploadTask, error) {
	var task entity.StorageUploadTask
	if err := s.db.Where("task_uuid = ?", strings.TrimSpace(taskUUID)).First(&task).Error; err != nil {
		return nil, errors.New("上传任务不存在")
	}
	if scope == nil || (!scope.IsSuperAdmin && !scope.AllData && task.CreatedBy != scope.UserID) {
		return nil, errors.New("无权操作该上传任务")
	}
	if task.Status != "uploading" {
		return nil, fmt.Errorf("上传任务当前状态为 %s，无法继续操作", task.Status)
	}
	if time.Now().After(task.ExpiresAt) {
		return nil, errors.New("上传任务已过期，请重新发起上传")
	}
	return &task, nil
}

func (s *UploadService) upsertUploadedPart(taskID uint, part dto.UploadedPartInfo) error {
	s.taskMu.Lock()
	defer s.taskMu.Unlock()

	var task entity.StorageUploadTask
	if err := s.db.First(&task, taskID).Error; err != nil {
		return err
	}
	parts := decodeUploadedParts(task.UploadedParts)
	updated := false
	for i := range parts {
		if parts[i].PartNumber == part.PartNumber {
			parts[i] = part
			updated = true
			break
		}
	}
	if !updated {
		parts = append(parts, part)
	}
	sort.Slice(parts, func(i, j int) bool {
		return parts[i].PartNumber < parts[j].PartNumber
	})
	raw, _ := json.Marshal(parts)
	return s.db.Model(&task).Update("uploaded_parts", string(raw)).Error
}

func decodeUploadedParts(raw string) []dto.UploadedPartInfo {
	if strings.TrimSpace(raw) == "" {
		return []dto.UploadedPartInfo{}
	}
	var out []dto.UploadedPartInfo
	if err := json.Unmarshal([]byte(raw), &out); err != nil {
		return []dto.UploadedPartInfo{}
	}
	return out
}

func chooseChunkSize(fileSize, requested int64) int64 {
	size := requested
	if size < minChunkSizeBytes {
		size = defaultChunkSizeBytes
	}
	if size > maxChunkSizeBytes {
		size = maxChunkSizeBytes
	}
	// 保证总分片数不超过 S3 10000 片硬限制
	minRequired := int64(math.Ceil(float64(fileSize) / float64(maxMultipartParts)))
	if minRequired > size {
		size = minRequired
	}
	return size
}

func getExt(name string) string {
	idx := strings.LastIndex(name, ".")
	if idx < 0 {
		return ""
	}
	return name[idx:]
}
