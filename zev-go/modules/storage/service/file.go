package service

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"zev-go/modules/storage/dto"
	"zev-go/modules/storage/entity"
	"zev-go/pkg/datascope"
	"zev-go/pkg/storage"

	"gorm.io/gorm"
)

// FileService 负责文件上传、哈希秒传、元数据检索、签名访问、回收站与引用计数物理删除
type FileService struct {
	db        *gorm.DB
	configSvc *ConfigService
}

func NewFileService(db *gorm.DB, configSvc *ConfigService) *FileService {
	return &FileService{
		db:        db,
		configSvc: configSvc,
	}
}

func (s *FileService) CheckHash(ctx context.Context, req dto.FileCheckHashReq, baseURL string, scope *datascope.Scope) (*dto.FileCheckHashRes, error) {
	cfg, drv, err := s.configSvc.ResolveActiveForWrite(req.ConfigID)
	if err != nil {
		return nil, err
	}
	ext, err := ValidateUploadPolicy(cfg, req.FileName, req.Size)
	if err != nil {
		return nil, err
	}
	if err := s.validateFolderAccess(req.FolderID, scope); err != nil {
		return nil, err
	}

	matched, err := s.tryInstantMatch(ctx, cfg, drv, strings.ToLower(req.SHA256), req.Size, req.FileName, ext, req.MimeType, req.FolderID, req.Visibility, req.BizType, req.BizID, scope)
	if err != nil {
		return nil, err
	}
	if matched == nil {
		return &dto.FileCheckHashRes{Matched: false}, nil
	}
	res := s.enrichFileRes(ctx, matched, baseURL)
	return &dto.FileCheckHashRes{Matched: true, File: &res}, nil
}

func (s *FileService) Upload(
	ctx context.Context,
	folderID, configID uint,
	visibility, bizType, bizID string,
	fileName string,
	fileSize int64,
	clientMime string,
	r io.Reader,
	baseURL string,
	scope *datascope.Scope,
) (*dto.FileRes, error) {
	cfg, drv, err := s.configSvc.ResolveActiveForWrite(configID)
	if err != nil {
		return nil, err
	}
	ext, err := ValidateUploadPolicy(cfg, fileName, fileSize)
	if err != nil {
		return nil, err
	}
	if err := s.validateFolderAccess(folderID, scope); err != nil {
		return nil, err
	}

	// 将上传流落盘到临时文件，避免大文件占满内存，同时完成 SHA-256 哈希计算与魔数探测
	tmpFile, err := os.CreateTemp("", "zev-upload-*")
	if err != nil {
		return nil, err
	}
	tmpPath := tmpFile.Name()
	defer func() {
		_ = tmpFile.Close()
		_ = os.Remove(tmpPath)
	}()

	hasher := sha256.New()
	var maxBytes int64
	if cfg.MaxFileSizeMB > 0 {
		maxBytes = cfg.MaxFileSizeMB * 1024 * 1024
	}
	var src io.Reader = r
	if maxBytes > 0 {
		src = io.LimitReader(r, maxBytes+1)
	}
	written, err := io.Copy(io.MultiWriter(tmpFile, hasher), src)
	if err != nil {
		return nil, err
	}
	if maxBytes > 0 && written > maxBytes {
		return nil, fmt.Errorf("文件大小超出该存储渠道限制（最大 %d MB）", cfg.MaxFileSizeMB)
	}

	header := make([]byte, 512)
	_, _ = tmpFile.Seek(0, io.SeekStart)
	n, _ := io.ReadFull(tmpFile, header)
	header = header[:n]
	mimeType := DetectMimeType(header, ext, clientMime)
	shaHex := hex.EncodeToString(hasher.Sum(nil))

	// 先尝试哈希秒传复用同渠道物理对象
	if matched, matchErr := s.tryInstantMatch(ctx, cfg, drv, shaHex, written, fileName, ext, mimeType, folderID, visibility, bizType, bizID, scope); matchErr == nil && matched != nil {
		res := s.enrichFileRes(ctx, matched, baseURL)
		return &res, nil
	}

	if _, err := tmpFile.Seek(0, io.SeekStart); err != nil {
		return nil, err
	}
	objectKey := BuildObjectKey(cfg.PathPrefix, ext)
	if _, err := drv.Put(ctx, objectKey, tmpFile, written, storage.PutOptions{
		ContentType: mimeType,
	}); err != nil {
		return nil, err
	}

	row, err := s.createFileRecord(cfg, folderID, fileName, ext, mimeType, written, shaHex, objectKey, visibility, bizType, bizID, scope)
	if err != nil {
		_ = drv.Delete(ctx, objectKey)
		return nil, err
	}
	res := s.enrichFileRes(ctx, row, baseURL)
	return &res, nil
}

// UploadThumbnail 为已有文件（如视频）附加或更新封面缩略图与媒体时长，限制 2MB 以内且仅允许常见图片格式
func (s *FileService) UploadThumbnail(
	ctx context.Context,
	id uint,
	duration float64,
	fileName string,
	clientMime string,
	r io.Reader,
	baseURL string,
	scope *datascope.Scope,
) (*dto.FileRes, error) {
	var row entity.StorageFile
	if err := s.db.First(&row, id).Error; err != nil {
		return nil, errors.New("文件不存在")
	}
	if !datascope.CanAccessRecord(scope, row.DeptID, row.CreatedBy) {
		return nil, errors.New("无权更新该文件封面")
	}
	cfg, drv, err := s.configSvc.ResolveByIDForRead(row.ConfigID)
	if err != nil {
		return nil, err
	}

	const maxThumbBytes = 2 * 1024 * 1024
	tmpFile, err := os.CreateTemp("", "zev-thumb-*")
	if err != nil {
		return nil, err
	}
	tmpPath := tmpFile.Name()
	defer func() {
		_ = tmpFile.Close()
		_ = os.Remove(tmpPath)
	}()

	written, err := io.Copy(tmpFile, io.LimitReader(r, maxThumbBytes+1))
	if err != nil {
		return nil, err
	}
	if written == 0 {
		return nil, errors.New("封面图片为空")
	}
	if written > maxThumbBytes {
		return nil, errors.New("封面图片不能超过 2 MB")
	}

	header := make([]byte, 512)
	_, _ = tmpFile.Seek(0, io.SeekStart)
	n, _ := io.ReadFull(tmpFile, header)
	header = header[:n]

	ext := strings.ToLower(filepath.Ext(strings.TrimSpace(filepath.Base(fileName))))
	if ext == "" {
		ext = ".webp"
	}
	mimeType := DetectMimeType(header, ext, clientMime)
	if !strings.HasPrefix(strings.ToLower(mimeType), "image/") {
		return nil, errors.New("封面文件必须为有效图片格式")
	}

	if _, err := tmpFile.Seek(0, io.SeekStart); err != nil {
		return nil, err
	}
	thumbKey := BuildThumbObjectKey(cfg.PathPrefix, ext)
	if _, err := drv.Put(ctx, thumbKey, tmpFile, written, storage.PutOptions{
		ContentType: mimeType,
	}); err != nil {
		return nil, err
	}

	oldThumbKey := row.ThumbObjectKey
	updates := map[string]any{
		"thumb_object_key": thumbKey,
	}
	if duration > 0 {
		updates["duration"] = duration
		row.Duration = duration
	}
	if err := s.db.Model(&row).Updates(updates).Error; err != nil {
		_ = drv.Delete(ctx, thumbKey)
		return nil, err
	}
	row.ThumbObjectKey = thumbKey

	// 若旧封面已不再被其他记录引用，则同步清理物理对象
	if oldThumbKey != "" && oldThumbKey != thumbKey {
		var remain int64
		if err := s.db.Unscoped().Model(&entity.StorageFile{}).
			Where("config_id = ? AND thumb_object_key = ?", row.ConfigID, oldThumbKey).
			Count(&remain).Error; err == nil && remain == 0 {
			_ = drv.Delete(ctx, oldThumbKey)
		}
	}

	res := s.enrichFileRes(ctx, &row, baseURL)
	return &res, nil
}

func (s *FileService) List(ctx context.Context, req dto.FileListReq, baseURL string, scope *datascope.Scope) ([]dto.FileRes, int64, error) {
	page, pageSize := normalizePagination(req.Page, req.PageSize, 24)
	var q *gorm.DB
	if req.OnlyTrashed {
		q = s.db.Unscoped().Model(&entity.StorageFile{}).
			Where("deleted_at IS NOT NULL").
			Scopes(datascope.Apply(scope, datascope.Options{}))
	} else {
		q = s.db.Model(&entity.StorageFile{}).
			Scopes(applyReadableFileScope(scope))
	}

	if !req.OnlyTrashed && req.FolderID != nil {
		q = q.Where("folder_id = ?", *req.FolderID)
	}
	if kw := strings.TrimSpace(req.Keyword); kw != "" {
		like := "%" + kw + "%"
		q = q.Where("name ILIKE ? OR ext ILIKE ?", like, like)
	}
	if cat := strings.TrimSpace(req.Category); cat != "" && cat != "all" {
		q = q.Where("category = ?", cat)
	}
	if req.ConfigID > 0 {
		q = q.Where("config_id = ?", req.ConfigID)
	}
	if vis := strings.TrimSpace(req.Visibility); vis != "" && vis != "all" {
		q = q.Where("visibility = ?", vis)
	}
	if biz := strings.TrimSpace(req.BizType); biz != "" {
		q = q.Where("biz_type = ?", biz)
	}
	if tagIDs := parseUintCSV(req.TagIDs); len(tagIDs) > 0 {
		q = q.Where("id IN (SELECT file_id FROM storage_file_tags WHERE tag_id IN ?)", tagIDs)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	orderExpr := resolveFileSort(req.SortBy, req.SortOrder, req.OnlyTrashed)
	var rows []entity.StorageFile
	if err := q.Order(orderExpr).Offset((page - 1) * pageSize).Limit(pageSize).Find(&rows).Error; err != nil {
		return nil, 0, err
	}

	return s.batchEnrichFileRes(ctx, rows, baseURL), total, nil
}

func (s *FileService) Get(ctx context.Context, id uint, baseURL string, scope *datascope.Scope) (*dto.FileRes, error) {
	var row entity.StorageFile
	if err := s.db.First(&row, id).Error; err != nil {
		return nil, err
	}
	if !canReadFile(scope, &row) {
		return nil, errors.New("无权访问该文件")
	}
	res := s.enrichFileRes(ctx, &row, baseURL)
	return &res, nil
}

func (s *FileService) GetAccessURL(ctx context.Context, id uint, download bool, baseURL string, scope *datascope.Scope) (*dto.FileAccessURLRes, error) {
	var row entity.StorageFile
	if err := s.db.First(&row, id).Error; err != nil {
		return nil, errors.New("文件不存在")
	}
	if !canReadFile(scope, &row) {
		return nil, errors.New("无权访问该文件")
	}
	expire := 15 * time.Minute
	urlStr, err := s.buildAccessURL(ctx, &row, download, baseURL, expire)
	if err != nil {
		return nil, err
	}
	return &dto.FileAccessURLRes{
		URL:       urlStr,
		ExpiresIn: int64(expire.Seconds()),
	}, nil
}

// OpenLocalRaw 校验 HMAC 签名并打开本地磁盘文件流，供 Range 播放与断点下载使用
func (s *FileService) OpenLocalRaw(ctx context.Context, id uint, expStr, dlStr, sig string) (io.ReadSeekCloser, *entity.StorageFile, bool, error) {
	ok, download := VerifyLocalRawSignature(id, expStr, dlStr, sig)
	if !ok {
		return nil, nil, false, errors.New("文件访问链接已失效或签名非法")
	}
	var row entity.StorageFile
	if err := s.db.First(&row, id).Error; err != nil {
		return nil, nil, false, errors.New("文件不存在")
	}
	cfg, drv, err := s.configSvc.ResolveByIDForRead(row.ConfigID)
	if err != nil {
		return nil, nil, false, err
	}
	if cfg.Driver != storage.DriverLocal {
		return nil, nil, false, errors.New("非本地存储文件不支持原始流代理")
	}
	rc, _, err := drv.Get(ctx, row.ObjectKey)
	if err != nil {
		return nil, nil, false, err
	}
	rsc, ok := rc.(io.ReadSeekCloser)
	if !ok {
		_ = rc.Close()
		return nil, nil, false, errors.New("底层驱动不支持流式定位")
	}
	return rsc, &row, download, nil
}

// OpenLocalThumb 校验 HMAC 签名并打开本地封面缩略图流
func (s *FileService) OpenLocalThumb(ctx context.Context, id uint, expStr, sig string) (io.ReadSeekCloser, *entity.StorageFile, string, error) {
	if !VerifyLocalThumbSignature(id, expStr, sig) {
		return nil, nil, "", errors.New("封面访问链接已失效或签名非法")
	}
	var row entity.StorageFile
	if err := s.db.First(&row, id).Error; err != nil {
		return nil, nil, "", errors.New("文件不存在")
	}
	if strings.TrimSpace(row.ThumbObjectKey) == "" {
		return nil, nil, "", errors.New("该文件未设置封面")
	}
	cfg, drv, err := s.configSvc.ResolveByIDForRead(row.ConfigID)
	if err != nil {
		return nil, nil, "", err
	}
	if cfg.Driver != storage.DriverLocal {
		return nil, nil, "", errors.New("非本地存储文件不支持原始流代理")
	}
	rc, info, err := drv.Get(ctx, row.ThumbObjectKey)
	if err != nil {
		return nil, nil, "", err
	}
	rsc, ok := rc.(io.ReadSeekCloser)
	if !ok {
		_ = rc.Close()
		return nil, nil, "", errors.New("底层驱动不支持流式定位")
	}
	contentType := ""
	if info != nil {
		contentType = info.ContentType
	}
	if contentType == "" {
		contentType = DetectMimeType(nil, filepath.Ext(row.ThumbObjectKey), "image/webp")
	}
	return rsc, &row, contentType, nil
}

func (s *FileService) Rename(req dto.FileRenameReq, scope *datascope.Scope) error {
	var row entity.StorageFile
	if err := s.db.First(&row, req.ID).Error; err != nil {
		return errors.New("文件不存在")
	}
	if !datascope.CanAccessRecord(scope, row.DeptID, row.CreatedBy) {
		return errors.New("无权重命名该文件")
	}
	name := strings.TrimSpace(filepath.Base(req.Name))
	if name == "" || name == "." || name == ".." {
		return errors.New("文件名不合法")
	}
	ext := strings.ToLower(filepath.Ext(name))
	category := DetectCategory(ext, row.MimeType)
	return s.db.Model(&row).Updates(map[string]any{
		"name":     name,
		"ext":      ext,
		"category": category,
	}).Error
}

func (s *FileService) Move(req dto.FileMoveReq, scope *datascope.Scope) error {
	if err := s.validateFolderAccess(req.FolderID, scope); err != nil {
		return err
	}
	var rows []entity.StorageFile
	if err := s.db.Where("id IN ?", req.IDs).Find(&rows).Error; err != nil {
		return err
	}
	for _, r := range rows {
		if !datascope.CanAccessRecord(scope, r.DeptID, r.CreatedBy) {
			return errors.New("包含无权移动的文件")
		}
	}
	return s.db.Model(&entity.StorageFile{}).Where("id IN ?", req.IDs).Update("folder_id", req.FolderID).Error
}

func (s *FileService) UpdateVisibility(req dto.FileVisibilityReq, scope *datascope.Scope) error {
	var rows []entity.StorageFile
	if err := s.db.Where("id IN ?", req.IDs).Find(&rows).Error; err != nil {
		return err
	}
	for _, r := range rows {
		if !datascope.CanAccessRecord(scope, r.DeptID, r.CreatedBy) {
			return errors.New("包含无权修改可见性的文件")
		}
	}
	return s.db.Model(&entity.StorageFile{}).Where("id IN ?", req.IDs).Update("visibility", req.Visibility).Error
}

func (s *FileService) SoftDelete(ids []uint, scope *datascope.Scope) error {
	var rows []entity.StorageFile
	if err := s.db.Where("id IN ?", ids).Find(&rows).Error; err != nil {
		return err
	}
	for _, r := range rows {
		if !datascope.CanAccessRecord(scope, r.DeptID, r.CreatedBy) {
			return errors.New("包含无权删除的文件")
		}
	}
	return s.db.Where("id IN ?", ids).Delete(&entity.StorageFile{}).Error
}

func (s *FileService) Restore(ids []uint, scope *datascope.Scope) error {
	var rows []entity.StorageFile
	if err := s.db.Unscoped().Where("id IN ? AND deleted_at IS NOT NULL", ids).Find(&rows).Error; err != nil {
		return err
	}
	for _, r := range rows {
		if !datascope.CanAccessRecord(scope, r.DeptID, r.CreatedBy) {
			return errors.New("包含无权还原的文件")
		}
	}
	return s.db.Unscoped().Model(&entity.StorageFile{}).Where("id IN ?", ids).Update("deleted_at", nil).Error
}

func (s *FileService) PermanentDelete(ctx context.Context, ids []uint, scope *datascope.Scope) error {
	var rows []entity.StorageFile
	if err := s.db.Unscoped().Where("id IN ?", ids).Find(&rows).Error; err != nil {
		return err
	}
	if len(rows) == 0 {
		return nil
	}
	for _, r := range rows {
		if !datascope.CanAccessRecord(scope, r.DeptID, r.CreatedBy) {
			return errors.New("包含无权彻底删除的文件")
		}
	}
	return s.purgeFiles(ctx, rows)
}

func (s *FileService) EmptyTrash(ctx context.Context, scope *datascope.Scope) error {
	var rows []entity.StorageFile
	if err := s.db.Unscoped().
		Where("deleted_at IS NOT NULL").
		Scopes(datascope.Apply(scope, datascope.Options{})).
		Find(&rows).Error; err != nil {
		return err
	}
	if len(rows) == 0 {
		return nil
	}
	return s.purgeFiles(ctx, rows)
}

// purgeFiles 事务删元数据与标签关联后，按 (config_id, object_key) 引用计数安全删除物理对象，避免误删秒传共享文件
func (s *FileService) purgeFiles(ctx context.Context, rows []entity.StorageFile) error {
	ids := make([]uint, 0, len(rows))
	type objRef struct {
		configID  uint
		objectKey string
	}
	refSet := make(map[objRef]struct{})
	thumbRefSet := make(map[objRef]struct{})
	for _, r := range rows {
		ids = append(ids, r.ID)
		refSet[objRef{configID: r.ConfigID, objectKey: r.ObjectKey}] = struct{}{}
		if strings.TrimSpace(r.ThumbObjectKey) != "" {
			thumbRefSet[objRef{configID: r.ConfigID, objectKey: r.ThumbObjectKey}] = struct{}{}
		}
	}

	err := s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("file_id IN ?", ids).Delete(&entity.StorageFileTag{}).Error; err != nil {
			return err
		}
		return tx.Unscoped().Where("id IN ?", ids).Delete(&entity.StorageFile{}).Error
	})
	if err != nil {
		return err
	}

	for ref := range refSet {
		var remain int64
		if err := s.db.Unscoped().Model(&entity.StorageFile{}).
			Where("config_id = ? AND object_key = ?", ref.configID, ref.objectKey).
			Count(&remain).Error; err != nil {
			continue
		}
		if remain > 0 {
			continue
		}
		if _, drv, drvErr := s.configSvc.ResolveByIDForRead(ref.configID); drvErr == nil {
			_ = drv.Delete(ctx, ref.objectKey)
		}
	}
	for ref := range thumbRefSet {
		var remain int64
		if err := s.db.Unscoped().Model(&entity.StorageFile{}).
			Where("config_id = ? AND thumb_object_key = ?", ref.configID, ref.objectKey).
			Count(&remain).Error; err != nil {
			continue
		}
		if remain > 0 {
			continue
		}
		if _, drv, drvErr := s.configSvc.ResolveByIDForRead(ref.configID); drvErr == nil {
			_ = drv.Delete(ctx, ref.objectKey)
		}
	}
	return nil
}

func (s *FileService) tryInstantMatch(
	ctx context.Context,
	cfg *entity.StorageConfig,
	drv storage.Driver,
	shaHex string,
	size int64,
	fileName, ext, clientMime string,
	folderID uint,
	visibility, bizType, bizID string,
	scope *datascope.Scope,
) (*entity.StorageFile, error) {
	if shaHex == "" {
		return nil, nil
	}
	var existing entity.StorageFile
	err := s.db.Where("config_id = ? AND sha256 = ? AND size = ?", cfg.ID, shaHex, size).
		Order("id ASC").
		First(&existing).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	// 确认底层物理对象确实存在才执行秒传
	if _, statErr := drv.Stat(ctx, existing.ObjectKey); statErr != nil {
		return nil, nil
	}
	mimeType := strings.TrimSpace(clientMime)
	if mimeType == "" {
		mimeType = existing.MimeType
	}
	if mimeType == "" {
		mimeType = DetectMimeType(nil, ext, "")
	}
	row, err := s.createFileRecord(cfg, folderID, fileName, ext, mimeType, size, shaHex, existing.ObjectKey, visibility, bizType, bizID, scope)
	if err != nil {
		return nil, err
	}
	// 秒传复用已有文件的封面与时长，避免重复抽帧
	if existing.ThumbObjectKey != "" || existing.Duration > 0 {
		_ = s.db.Model(row).Updates(map[string]any{
			"thumb_object_key": existing.ThumbObjectKey,
			"duration":         existing.Duration,
		}).Error
		row.ThumbObjectKey = existing.ThumbObjectKey
		row.Duration = existing.Duration
	}
	return row, nil
}

func (s *FileService) createFileRecord(
	cfg *entity.StorageConfig,
	folderID uint,
	fileName, ext, mimeType string,
	size int64,
	shaHex, objectKey string,
	visibility, bizType, bizID string,
	scope *datascope.Scope,
) (*entity.StorageFile, error) {
	vis := strings.TrimSpace(visibility)
	if vis == "" {
		vis = "private"
	}
	cleanName := strings.TrimSpace(filepath.Base(fileName))
	row := entity.StorageFile{
		FolderID:   folderID,
		ConfigID:   cfg.ID,
		Name:       cleanName,
		Ext:        ext,
		MimeType:   mimeType,
		Category:   DetectCategory(ext, mimeType),
		Size:       size,
		SHA256:     shaHex,
		Bucket:     cfg.Bucket,
		ObjectKey:  objectKey,
		Visibility: vis,
		BizType:    strings.TrimSpace(bizType),
		BizID:      strings.TrimSpace(bizID),
	}
	if scope != nil {
		row.DeptID = scope.DeptID
		row.CreatedBy = scope.UserID
	}
	if err := s.db.Create(&row).Error; err != nil {
		return nil, err
	}
	return &row, nil
}

func (s *FileService) validateFolderAccess(folderID uint, scope *datascope.Scope) error {
	if folderID == 0 {
		return nil
	}
	var folder entity.StorageFolder
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&folder, folderID).Error; err != nil {
		return errors.New("目标文件夹不存在或无权限访问")
	}
	return nil
}

func (s *FileService) buildAccessURL(ctx context.Context, row *entity.StorageFile, download bool, baseURL string, expire time.Duration) (string, error) {
	cfg, drv, err := s.configSvc.ResolveByIDForRead(row.ConfigID)
	if err != nil {
		return "", err
	}
	return buildAccessURLWithDriver(ctx, cfg, drv, row, download, baseURL, expire)
}

func buildAccessURLWithDriver(ctx context.Context, cfg *entity.StorageConfig, drv storage.Driver, row *entity.StorageFile, download bool, baseURL string, expire time.Duration) (string, error) {
	if cfg.Driver == storage.DriverLocal {
		return BuildLocalRawURL(baseURL, row.ID, time.Now().Add(expire).Unix(), download), nil
	}
	if !download && row.Visibility == "public" && strings.TrimSpace(cfg.CustomDomain) != "" {
		return strings.TrimRight(cfg.CustomDomain, "/") + "/" + strings.TrimPrefix(row.ObjectKey, "/"), nil
	}
	disp := "inline"
	if download {
		disp = fmt.Sprintf("attachment; filename*=UTF-8''%s", url.PathEscape(row.Name))
	}
	return drv.PresignGet(ctx, row.ObjectKey, storage.PresignOptions{
		Expire:             expire,
		ContentDisposition: disp,
	})
}

func (s *FileService) buildThumbURL(ctx context.Context, row *entity.StorageFile, baseURL string, expire time.Duration) (string, error) {
	if strings.TrimSpace(row.ThumbObjectKey) == "" {
		return "", nil
	}
	cfg, drv, err := s.configSvc.ResolveByIDForRead(row.ConfigID)
	if err != nil {
		return "", err
	}
	return buildThumbURLWithDriver(ctx, cfg, drv, row, baseURL, expire)
}

func buildThumbURLWithDriver(ctx context.Context, cfg *entity.StorageConfig, drv storage.Driver, row *entity.StorageFile, baseURL string, expire time.Duration) (string, error) {
	if strings.TrimSpace(row.ThumbObjectKey) == "" {
		return "", nil
	}
	if cfg.Driver == storage.DriverLocal {
		return BuildLocalThumbURL(baseURL, row.ID, time.Now().Add(expire).Unix()), nil
	}
	if row.Visibility == "public" && strings.TrimSpace(cfg.CustomDomain) != "" {
		return strings.TrimRight(cfg.CustomDomain, "/") + "/" + strings.TrimPrefix(row.ThumbObjectKey, "/"), nil
	}
	return drv.PresignGet(ctx, row.ThumbObjectKey, storage.PresignOptions{
		Expire:             expire,
		ContentDisposition: "inline",
	})
}

func (s *FileService) enrichFileRes(ctx context.Context, row *entity.StorageFile, baseURL string) dto.FileRes {
	list := s.batchEnrichFileRes(ctx, []entity.StorageFile{*row}, baseURL)
	if len(list) > 0 {
		return list[0]
	}
	return dto.FileRes{}
}

func (s *FileService) batchEnrichFileRes(ctx context.Context, rows []entity.StorageFile, baseURL string) []dto.FileRes {
	if len(rows) == 0 {
		return []dto.FileRes{}
	}
	cfgIDs := make([]uint, 0)
	folderIDs := make([]uint, 0)
	fileIDs := make([]uint, 0, len(rows))
	for _, r := range rows {
		fileIDs = append(fileIDs, r.ID)
		if r.ConfigID > 0 {
			cfgIDs = append(cfgIDs, r.ConfigID)
		}
		if r.FolderID > 0 {
			folderIDs = append(folderIDs, r.FolderID)
		}
	}

	cfgMap := make(map[uint]entity.StorageConfig)
	if len(cfgIDs) > 0 {
		var cfgs []entity.StorageConfig
		_ = s.db.Unscoped().Where("id IN ?", cfgIDs).Find(&cfgs).Error
		for _, c := range cfgs {
			cfgMap[c.ID] = c
		}
	}

	folderMap := make(map[uint]string)
	if len(folderIDs) > 0 {
		var folders []entity.StorageFolder
		_ = s.db.Unscoped().Where("id IN ?", folderIDs).Find(&folders).Error
		for _, f := range folders {
			folderMap[f.ID] = f.Name
		}
	}

	tagMap := make(map[uint][]dto.FileTagBrief)
	var tagRows []struct {
		FileID uint
		TagID  uint
		Name   string
		Color  string
	}
	_ = s.db.Table("storage_file_tags").
		Select("storage_file_tags.file_id, storage_tags.id AS tag_id, storage_tags.name, storage_tags.color").
		Joins("JOIN storage_tags ON storage_tags.id = storage_file_tags.tag_id AND storage_tags.deleted_at IS NULL").
		Where("storage_file_tags.file_id IN ?", fileIDs).
		Scan(&tagRows).Error
	for _, tr := range tagRows {
		tagMap[tr.FileID] = append(tagMap[tr.FileID], dto.FileTagBrief{
			ID:    tr.TagID,
			Name:  tr.Name,
			Color: tr.Color,
		})
	}

	type resolvedDriver struct {
		cfg *entity.StorageConfig
		drv storage.Driver
	}
	driverCache := make(map[uint]*resolvedDriver, len(cfgMap))
	resolveCached := func(configID uint) (*entity.StorageConfig, storage.Driver, error) {
		if hit, ok := driverCache[configID]; ok {
			return hit.cfg, hit.drv, nil
		}
		c, d, err := s.configSvc.ResolveByIDForRead(configID)
		if err != nil {
			return nil, nil, err
		}
		driverCache[configID] = &resolvedDriver{cfg: c, drv: d}
		return c, d, nil
	}

	out := make([]dto.FileRes, 0, len(rows))
	for i := range rows {
		r := rows[i]
		cfg := cfgMap[r.ConfigID]
		tags := tagMap[r.ID]
		if tags == nil {
			tags = []dto.FileTagBrief{}
		}
		var previewURL, downloadURL, thumbURL string
		if !r.DeletedAt.Valid {
			if rc, rd, err := resolveCached(r.ConfigID); err == nil {
				expire := 15 * time.Minute
				previewURL, _ = buildAccessURLWithDriver(ctx, rc, rd, &r, false, baseURL, expire)
				downloadURL, _ = buildAccessURLWithDriver(ctx, rc, rd, &r, true, baseURL, expire)
				if r.ThumbObjectKey != "" {
					thumbURL, _ = buildThumbURLWithDriver(ctx, rc, rd, &r, baseURL, expire)
				}
			}
		}
		var deletedAt *time.Time
		if r.DeletedAt.Valid {
			t := r.DeletedAt.Time
			deletedAt = &t
		}
		out = append(out, dto.FileRes{
			ID:          r.ID,
			FolderID:    r.FolderID,
			FolderName:  folderMap[r.FolderID],
			ConfigID:    r.ConfigID,
			ConfigName:  cfg.Name,
			Driver:      cfg.Driver,
			Name:        r.Name,
			Ext:         r.Ext,
			MimeType:    r.MimeType,
			Category:    r.Category,
			Size:        r.Size,
			SHA256:      r.SHA256,
			Bucket:      r.Bucket,
			ObjectKey:   r.ObjectKey,
			Visibility:  r.Visibility,
			BizType:     r.BizType,
			BizID:       r.BizID,
			CreatedBy:   r.CreatedBy,
			Tags:        tags,
			PreviewURL:  previewURL,
			DownloadURL: downloadURL,
			ThumbURL:    thumbURL,
			Duration:    r.Duration,
			CreatedAt:   r.CreatedAt,
			UpdatedAt:   r.UpdatedAt,
			DeletedAt:   deletedAt,
		})
	}
	return out
}

func parseUintCSV(raw string) []uint {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	parts := strings.Split(raw, ",")
	out := make([]uint, 0, len(parts))
	for _, p := range parts {
		if id, err := strconv.ParseUint(strings.TrimSpace(p), 10, 64); err == nil && id > 0 {
			out = append(out, uint(id))
		}
	}
	return out
}

func resolveFileSort(sortBy, sortOrder string, onlyTrashed bool) string {
	dir := "DESC"
	if strings.EqualFold(sortOrder, "asc") {
		dir = "ASC"
	}
	switch sortBy {
	case "size":
		return "size " + dir + ", id DESC"
	case "name":
		return "name " + dir + ", id DESC"
	default:
		if onlyTrashed {
			return "deleted_at DESC, id DESC"
		}
		return "created_at " + dir + ", id DESC"
	}
}
