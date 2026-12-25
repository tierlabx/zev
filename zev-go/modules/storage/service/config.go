package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"zev-go/config"
	"zev-go/modules/storage/dto"
	"zev-go/modules/storage/entity"
	"zev-go/pkg/datascope"
	"zev-go/pkg/secret"
	"zev-go/pkg/storage"

	"gorm.io/gorm"
)

// ConfigService 负责多对象存储渠道配置、密钥加密存储、热切换缓存失效与探活/CORS 配置
type ConfigService struct {
	db      *gorm.DB
	manager *storage.Manager
}

func NewConfigService(db *gorm.DB, manager *storage.Manager) *ConfigService {
	return &ConfigService{
		db:      db,
		manager: manager,
	}
}

// EnsureDefaultConfig 在系统首次启动且尚未存在任何存储配置时，按环境变量引导生成初始存储渠道
// 后续若管理员在后台修改或切换默认渠道，重启服务不会覆盖已有数据库配置
func (s *ConfigService) EnsureDefaultConfig(appCfg config.Config) error {
	var count int64
	if err := s.db.Model(&entity.StorageConfig{}).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		if err := s.reconcileEncryptedCredentials(appCfg); err != nil {
			return err
		}
		s.warmDefaultS3Bucket()
		return nil
	}

	rows, err := BuildInitialConfigs(appCfg)
	if err != nil {
		return err
	}
	if err := s.db.Create(&rows).Error; err != nil {
		return err
	}
	s.warmDefaultS3Bucket()
	return nil
}

// warmDefaultS3Bucket 启动时非阻塞预热默认 S3/RustFS 存储桶，确保首次上传无需等待或报 NoSuchBucket
func (s *ConfigService) warmDefaultS3Bucket() {
	var row entity.StorageConfig
	if err := s.db.Where("driver = ? AND is_default = ? AND status = 0", storage.DriverS3, true).First(&row).Error; err != nil {
		return
	}
	drv, err := s.buildAndCacheDriver(&row)
	if err != nil {
		slog.Warn("启动预热默认对象存储驱动失败", "config_id", row.ID, "config_name", row.Name, "err", err)
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := drv.Ping(ctx); err != nil {
		slog.Warn("启动预热默认对象存储桶失败（首次上传将自动重试建桶）", "config_id", row.ID, "bucket", row.Bucket, "err", err)
		return
	}
	slog.Info("默认对象存储桶预热就绪", "config_id", row.ID, "config_name", row.Name, "bucket", row.Bucket)
}

// reconcileEncryptedCredentials 启动时自动检查存量 S3/RustFS 渠道密文：
// 当 APP_SECRET_KEY / JWT_SECRET 变更导致历史密文无法直接解密时，尝试用历史回退密钥或环境引导明文重加密自愈
func (s *ConfigService) reconcileEncryptedCredentials(appCfg config.Config) error {
	var rows []entity.StorageConfig
	if err := s.db.Where("driver = ?", storage.DriverS3).Find(&rows).Error; err != nil {
		return err
	}
	for i := range rows {
		row := &rows[i]
		updates, repaired, err := recoverEncryptedCredential(row, appCfg)
		if err != nil {
			slog.Warn("存储渠道凭据解密校验失败，请前往后台「文件存储 -> 存储配置」重新保存密钥",
				"config_id", row.ID,
				"config_name", row.Name,
				"err", err,
			)
			continue
		}
		if !repaired || len(updates) == 0 {
			continue
		}
		if err := s.db.Model(&entity.StorageConfig{}).Where("id = ?", row.ID).Updates(updates).Error; err != nil {
			slog.Warn("存储渠道凭据自动重加密写回失败", "config_id", row.ID, "err", err)
			continue
		}
		s.manager.Invalidate(row.ID)
		slog.Warn("检测到存储渠道凭据由历史密钥加密，已自动使用当前主密钥重加密完成自愈",
			"config_id", row.ID,
			"config_name", row.Name,
		)
	}
	return nil
}

// recoverEncryptedCredential 对单条 S3/RustFS 配置校验并在需要时恢复加密凭据
func recoverEncryptedCredential(row *entity.StorageConfig, appCfg config.Config) (map[string]any, bool, error) {
	if row.Driver != storage.DriverS3 {
		return nil, false, nil
	}
	if row.AccessKeyEncrypted == "" && row.SecretKeyEncrypted == "" {
		return nil, false, nil
	}

	akPlain, akErr := secret.Decrypt(row.AccessKeyEncrypted, "")
	skPlain, skErr := secret.Decrypt(row.SecretKeyEncrypted, "")
	if akErr == nil && skErr == nil {
		return nil, false, nil
	}

	// 第一级：尝试历史默认/回退密钥解密
	if akErr != nil {
		if plain, _, err := secret.DecryptWithFallback(row.AccessKeyEncrypted); err == nil {
			akPlain = plain
			akErr = nil
		}
	}
	if skErr != nil {
		if plain, _, err := secret.DecryptWithFallback(row.SecretKeyEncrypted); err == nil {
			skPlain = plain
			skErr = nil
		}
	}

	// 第二级：匹配当前环境变量引导的 RustFS / S3 渠道时，使用环境明文补齐
	if akErr != nil || skErr != nil {
		envAK, envSK, matched := matchEnvBootstrapCredentials(row, appCfg)
		if matched {
			if akErr != nil {
				akPlain = envAK
				akErr = nil
			}
			if skErr != nil {
				skPlain = envSK
				skErr = nil
			}
		}
	}

	if akErr != nil {
		return nil, false, akErr
	}
	if skErr != nil {
		return nil, false, skErr
	}

	akEnc, err := secret.Encrypt(akPlain, "")
	if err != nil {
		return nil, false, err
	}
	skEnc, err := secret.Encrypt(skPlain, "")
	if err != nil {
		return nil, false, err
	}

	return map[string]any{
		"access_key_encrypted": akEnc,
		"access_key_masked":    secret.MaskSecret(akPlain),
		"secret_key_encrypted": skEnc,
		"secret_key_masked":    secret.MaskSecret(skPlain),
	}, true, nil
}

func matchEnvBootstrapCredentials(row *entity.StorageConfig, appCfg config.Config) (string, string, bool) {
	if row.Preset == storage.PresetRustFS {
		ak := strings.TrimSpace(appCfg.RustFSAccessKey)
		sk := strings.TrimSpace(appCfg.RustFSSecretKey)
		if ak != "" && sk != "" {
			return ak, sk, true
		}
	}
	if row.Driver == storage.DriverS3 {
		envEp := strings.TrimRight(strings.TrimSpace(appCfg.S3Endpoint), "/")
		rowEp := strings.TrimRight(strings.TrimSpace(row.Endpoint), "/")
		envBucket := strings.TrimSpace(appCfg.S3Bucket)
		rowBucket := strings.TrimSpace(row.Bucket)
		ak := strings.TrimSpace(appCfg.S3AccessKey)
		sk := strings.TrimSpace(appCfg.S3SecretKey)
		if envEp != "" && envBucket != "" && rowEp == envEp && rowBucket == envBucket && ak != "" && sk != "" {
			return ak, sk, true
		}
	}
	return "", "", false
}

// BuildInitialConfigs 根据运行配置构造首次初始化所需的存储渠道记录（Local 始终兜底存在，RustFS / S3 按需设为默认）
func BuildInitialConfigs(appCfg config.Config) ([]entity.StorageConfig, error) {
	root := strings.TrimSpace(appCfg.StorageLocalRoot)
	if root == "" {
		root = "./storage_data"
	}

	provider := strings.ToLower(strings.TrimSpace(appCfg.StorageProvider))
	localDefault := true
	var extra *entity.StorageConfig

	switch provider {
	case storage.PresetRustFS:
		ep := strings.TrimRight(strings.TrimSpace(appCfg.RustFSEndpoint), "/")
		if ep == "" {
			ep = "http://rustfs:9000"
		}
		pubEp := strings.TrimRight(strings.TrimSpace(appCfg.RustFSPublicEndpoint), "/")
		if pubEp == "" {
			pubEp = "http://localhost:9000"
		}
		bucket := strings.TrimSpace(appCfg.RustFSBucket)
		if bucket == "" {
			bucket = "zev-files"
		}
		akEnc, err := secret.Encrypt(strings.TrimSpace(appCfg.RustFSAccessKey), "")
		if err != nil {
			return nil, err
		}
		skEnc, err := secret.Encrypt(strings.TrimSpace(appCfg.RustFSSecretKey), "")
		if err != nil {
			return nil, err
		}
		localDefault = false
		extra = &entity.StorageConfig{
			Name:               "RustFS 对象存储",
			Driver:             storage.DriverS3,
			Preset:             storage.PresetRustFS,
			Endpoint:           ep,
			PublicEndpoint:     pubEp,
			Region:             "us-east-1",
			Bucket:             bucket,
			UsePathStyle:       true,
			AccessKeyEncrypted: akEnc,
			AccessKeyMasked:    secret.MaskSecret(appCfg.RustFSAccessKey),
			SecretKeyEncrypted: skEnc,
			SecretKeyMasked:    secret.MaskSecret(appCfg.RustFSSecretKey),
			IsDefault:          true,
			Status:             0,
			MaxFileSizeMB:      500,
			Remark:             "根据 STORAGE_PROVIDER=rustfs 自动引导的默认自建对象存储渠道",
		}
	case storage.DriverS3:
		ep := strings.TrimRight(strings.TrimSpace(appCfg.S3Endpoint), "/")
		bucket := strings.TrimSpace(appCfg.S3Bucket)
		if ep != "" && bucket != "" {
			pubEp := strings.TrimRight(strings.TrimSpace(appCfg.S3PublicEndpoint), "/")
			if pubEp == "" {
				pubEp = ep
			}
			preset := strings.ToLower(strings.TrimSpace(appCfg.S3Preset))
			if preset == "" {
				preset = storage.PresetCustom
			}
			akEnc, err := secret.Encrypt(strings.TrimSpace(appCfg.S3AccessKey), "")
			if err != nil {
				return nil, err
			}
			skEnc, err := secret.Encrypt(strings.TrimSpace(appCfg.S3SecretKey), "")
			if err != nil {
				return nil, err
			}
			localDefault = false
			extra = &entity.StorageConfig{
				Name:               "公有云对象存储",
				Driver:             storage.DriverS3,
				Preset:             preset,
				Endpoint:           ep,
				PublicEndpoint:     pubEp,
				CustomDomain:       strings.TrimRight(strings.TrimSpace(appCfg.S3CustomDomain), "/"),
				Region:             strings.TrimSpace(appCfg.S3Region),
				Bucket:             bucket,
				UsePathStyle:       appCfg.S3UsePathStyle,
				AccessKeyEncrypted: akEnc,
				AccessKeyMasked:    secret.MaskSecret(appCfg.S3AccessKey),
				SecretKeyEncrypted: skEnc,
				SecretKeyMasked:    secret.MaskSecret(appCfg.S3SecretKey),
				IsDefault:          true,
				Status:             0,
				MaxFileSizeMB:      500,
				Remark:             "根据 STORAGE_PROVIDER=s3 自动引导的默认外部对象存储渠道",
			}
		}
	}

	localCfg := entity.StorageConfig{
		Name:          "默认本地存储",
		Driver:        storage.DriverLocal,
		Preset:        storage.PresetLocal,
		BasePath:      root,
		IsDefault:     localDefault,
		Status:        0,
		MaxFileSizeMB: 500,
		Remark:        "系统自动初始化的本地磁盘存储渠道（支持随时在后台切换默认渠道）",
	}

	if extra != nil {
		return []entity.StorageConfig{localCfg, *extra}, nil
	}
	return []entity.StorageConfig{localCfg}, nil
}

func (s *ConfigService) List(req dto.ConfigListReq, scope *datascope.Scope) ([]dto.ConfigRes, int64, error) {
	page, pageSize := normalizePagination(req.Page, req.PageSize, 20)
	q := s.db.Model(&entity.StorageConfig{}).Scopes(datascope.Apply(scope, datascope.Options{}))
	if kw := strings.TrimSpace(req.Keyword); kw != "" {
		like := "%" + kw + "%"
		q = q.Where("name ILIKE ? OR bucket ILIKE ? OR endpoint ILIKE ?", like, like, like)
	}
	if drv := strings.TrimSpace(req.Driver); drv != "" {
		q = q.Where("driver = ?", drv)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var rows []entity.StorageConfig
	if err := q.Order("is_default DESC, id ASC").Offset((page - 1) * pageSize).Limit(pageSize).Find(&rows).Error; err != nil {
		return nil, 0, err
	}

	statsMap := s.loadUsageStats(rows)
	list := make([]dto.ConfigRes, 0, len(rows))
	for _, r := range rows {
		st := statsMap[r.ID]
		list = append(list, toConfigRes(r, st.count, st.bytes))
	}
	return list, total, nil
}

func (s *ConfigService) Options(scope *datascope.Scope) ([]dto.ConfigOptionRes, error) {
	var rows []entity.StorageConfig
	err := s.db.Model(&entity.StorageConfig{}).
		Scopes(datascope.Apply(scope, datascope.Options{})).
		Where("status = 0").
		Order("is_default DESC, id ASC").
		Find(&rows).Error
	if err != nil {
		return nil, err
	}
	res := make([]dto.ConfigOptionRes, 0, len(rows))
	for _, r := range rows {
		res = append(res, dto.ConfigOptionRes{
			ID:            r.ID,
			Name:          r.Name,
			Driver:        r.Driver,
			Preset:        r.Preset,
			IsDefault:     r.IsDefault,
			MaxFileSizeMB: r.MaxFileSizeMB,
			AllowedExts:   r.AllowedExts,
		})
	}
	return res, nil
}

func (s *ConfigService) Get(id uint, scope *datascope.Scope) (*dto.ConfigRes, error) {
	var row entity.StorageConfig
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&row, id).Error; err != nil {
		return nil, err
	}
	stats := s.loadUsageStats([]entity.StorageConfig{row})
	st := stats[row.ID]
	res := toConfigRes(row, st.count, st.bytes)
	return &res, nil
}

func (s *ConfigService) Create(req dto.ConfigCreateReq, scope *datascope.Scope) (*dto.ConfigRes, error) {
	if err := validateDriverFields(req.Driver, req.Endpoint, req.Bucket, req.BasePath); err != nil {
		return nil, err
	}
	akEnc, err := secret.Encrypt(strings.TrimSpace(req.AccessKey), "")
	if err != nil {
		return nil, err
	}
	skEnc, err := secret.Encrypt(strings.TrimSpace(req.SecretKey), "")
	if err != nil {
		return nil, err
	}

	maxSize := req.MaxFileSizeMB
	if maxSize <= 0 {
		maxSize = 500
	}
	preset := strings.TrimSpace(req.Preset)
	if preset == "" {
		preset = req.Driver
	}

	row := entity.StorageConfig{
		Name:               strings.TrimSpace(req.Name),
		Driver:             strings.ToLower(strings.TrimSpace(req.Driver)),
		Preset:             strings.ToLower(preset),
		Endpoint:           strings.TrimRight(strings.TrimSpace(req.Endpoint), "/"),
		PublicEndpoint:     strings.TrimRight(strings.TrimSpace(req.PublicEndpoint), "/"),
		CustomDomain:       strings.TrimRight(strings.TrimSpace(req.CustomDomain), "/"),
		Region:             strings.TrimSpace(req.Region),
		Bucket:             strings.TrimSpace(req.Bucket),
		BasePath:           strings.TrimSpace(req.BasePath),
		PathPrefix:         strings.Trim(strings.TrimSpace(req.PathPrefix), "/"),
		UsePathStyle:       req.UsePathStyle,
		AccessKeyEncrypted: akEnc,
		AccessKeyMasked:    secret.MaskSecret(req.AccessKey),
		SecretKeyEncrypted: skEnc,
		SecretKeyMasked:    secret.MaskSecret(req.SecretKey),
		IsDefault:          req.IsDefault,
		Status:             req.Status,
		MaxFileSizeMB:      maxSize,
		AllowedExts:        strings.TrimSpace(req.AllowedExts),
		Remark:             strings.TrimSpace(req.Remark),
	}
	if row.IsDefault && row.Status != 0 {
		return nil, errors.New("默认存储渠道必须保持启用状态")
	}
	if scope != nil {
		row.DeptID = scope.DeptID
		row.CreatedBy = scope.UserID
	}

	err = s.db.Transaction(func(tx *gorm.DB) error {
		if row.IsDefault {
			if err := tx.Model(&entity.StorageConfig{}).Where("is_default = ?", true).Update("is_default", false).Error; err != nil {
				return err
			}
		}
		return tx.Create(&row).Error
	})
	if err != nil {
		return nil, err
	}
	res := toConfigRes(row, 0, 0)
	return &res, nil
}

func (s *ConfigService) Update(req dto.ConfigUpdateReq, scope *datascope.Scope) (*dto.ConfigRes, error) {
	if err := validateDriverFields(req.Driver, req.Endpoint, req.Bucket, req.BasePath); err != nil {
		return nil, err
	}
	var existing entity.StorageConfig
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&existing, req.ID).Error; err != nil {
		return nil, err
	}
	if existing.IsDefault && !req.IsDefault {
		return nil, errors.New("不能直接取消当前默认渠道，请通过设为默认切换至其他启用渠道")
	}
	if req.IsDefault && req.Status != 0 {
		return nil, errors.New("默认存储渠道必须保持启用状态")
	}

	maxSize := req.MaxFileSizeMB
	if maxSize <= 0 {
		maxSize = 500
	}
	preset := strings.TrimSpace(req.Preset)
	if preset == "" {
		preset = req.Driver
	}

	updates := map[string]any{
		"name":             strings.TrimSpace(req.Name),
		"driver":           strings.ToLower(strings.TrimSpace(req.Driver)),
		"preset":           strings.ToLower(preset),
		"endpoint":         strings.TrimRight(strings.TrimSpace(req.Endpoint), "/"),
		"public_endpoint":  strings.TrimRight(strings.TrimSpace(req.PublicEndpoint), "/"),
		"custom_domain":    strings.TrimRight(strings.TrimSpace(req.CustomDomain), "/"),
		"region":           strings.TrimSpace(req.Region),
		"bucket":           strings.TrimSpace(req.Bucket),
		"base_path":        strings.TrimSpace(req.BasePath),
		"path_prefix":      strings.Trim(strings.TrimSpace(req.PathPrefix), "/"),
		"use_path_style":   req.UsePathStyle,
		"is_default":       req.IsDefault,
		"status":           req.Status,
		"max_file_size_mb": maxSize,
		"allowed_exts":     strings.TrimSpace(req.AllowedExts),
		"remark":           strings.TrimSpace(req.Remark),
	}

	if ak := strings.TrimSpace(req.AccessKey); ak != "" {
		akEnc, err := secret.Encrypt(ak, "")
		if err != nil {
			return nil, err
		}
		updates["access_key_encrypted"] = akEnc
		updates["access_key_masked"] = secret.MaskSecret(ak)
	}
	if sk := strings.TrimSpace(req.SecretKey); sk != "" {
		skEnc, err := secret.Encrypt(sk, "")
		if err != nil {
			return nil, err
		}
		updates["secret_key_encrypted"] = skEnc
		updates["secret_key_masked"] = secret.MaskSecret(sk)
	}

	err := s.db.Transaction(func(tx *gorm.DB) error {
		if req.IsDefault {
			if err := tx.Model(&entity.StorageConfig{}).Where("id <> ? AND is_default = ?", existing.ID, true).Update("is_default", false).Error; err != nil {
				return err
			}
		}
		return tx.Model(&existing).Updates(updates).Error
	})
	if err != nil {
		return nil, err
	}

	// 热切换关键：主动失效管理器缓存的旧驱动实例
	s.manager.Invalidate(existing.ID)
	return s.Get(existing.ID, scope)
}

func (s *ConfigService) Delete(id uint, scope *datascope.Scope) error {
	var existing entity.StorageConfig
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&existing, id).Error; err != nil {
		return err
	}
	if existing.IsDefault {
		return errors.New("不能删除当前默认存储渠道，请先切换默认渠道")
	}

	var fileCount int64
	if err := s.db.Model(&entity.StorageFile{}).Unscoped().Where("config_id = ?", existing.ID).Count(&fileCount).Error; err != nil {
		return err
	}
	if fileCount > 0 {
		return fmt.Errorf("该存储渠道下仍有 %d 条文件记录（含回收站），请先彻底清理后再删除", fileCount)
	}

	if err := s.db.Delete(&existing).Error; err != nil {
		return err
	}
	s.manager.Invalidate(existing.ID)
	return nil
}

func (s *ConfigService) SetDefault(id uint, scope *datascope.Scope) error {
	var existing entity.StorageConfig
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&existing, id).Error; err != nil {
		return err
	}
	if existing.Status != 0 {
		return errors.New("禁用的存储渠道不能设为默认")
	}
	return s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&entity.StorageConfig{}).Where("is_default = ?", true).Update("is_default", false).Error; err != nil {
			return err
		}
		return tx.Model(&existing).Update("is_default", true).Error
	})
}

func (s *ConfigService) Ping(ctx context.Context, id uint, scope *datascope.Scope) (*dto.ConfigPingRes, error) {
	var row entity.StorageConfig
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&row, id).Error; err != nil {
		return nil, err
	}
	cfg, err := s.toDriverConfig(&row)
	if err != nil {
		return &dto.ConfigPingRes{Reachable: false, Message: "解密存储凭据失败: " + err.Error()}, nil
	}
	drv, err := storage.BuildDriver(cfg)
	if err != nil {
		return &dto.ConfigPingRes{Reachable: false, Message: err.Error()}, nil
	}

	start := time.Now()
	if err := drv.Ping(ctx); err != nil {
		return &dto.ConfigPingRes{
			Reachable: false,
			LatencyMs: time.Since(start).Milliseconds(),
			Message:   err.Error(),
		}, nil
	}
	return &dto.ConfigPingRes{
		Reachable: true,
		LatencyMs: time.Since(start).Milliseconds(),
		Message:   "存储连接与存储桶就绪",
	}, nil
}

func (s *ConfigService) ConfigureCORS(ctx context.Context, id uint, req dto.ConfigCORSReq, scope *datascope.Scope) error {
	var row entity.StorageConfig
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&row, id).Error; err != nil {
		return err
	}
	if row.Driver != storage.DriverS3 {
		return errors.New("仅 S3 兼容对象存储需要配置 Bucket CORS")
	}
	drv, err := s.buildAndCacheDriver(&row)
	if err != nil {
		return err
	}
	return drv.ConfigureCORS(ctx, req.AllowedOrigins)
}

// ResolveActiveForWrite 解析用于新文件写入的目标存储渠道（传 0 则取默认启用渠道）
func (s *ConfigService) ResolveActiveForWrite(configID uint) (*entity.StorageConfig, storage.Driver, error) {
	var row entity.StorageConfig
	var err error
	if configID > 0 {
		err = s.db.Where("id = ?", configID).First(&row).Error
		if err != nil {
			return nil, nil, errors.New("指定的存储渠道不存在")
		}
		if row.Status != 0 {
			return nil, nil, errors.New("指定的存储渠道已禁用")
		}
	} else {
		err = s.db.Where("is_default = ? AND status = 0", true).Order("id ASC").First(&row).Error
		if err != nil {
			// 回退兜底取第一条启用渠道
			if err2 := s.db.Where("status = 0").Order("id ASC").First(&row).Error; err2 != nil {
				return nil, nil, errors.New("系统中暂无可用的启用存储渠道，请先在存储配置中添加")
			}
		}
	}
	drv, err := s.buildAndCacheDriver(&row)
	if err != nil {
		return nil, nil, err
	}
	return &row, drv, nil
}

// ResolveByIDForRead 解析任意历史文件绑定的存储渠道（允许读取已禁用但未删除渠道，保证存量文件不断链）
func (s *ConfigService) ResolveByIDForRead(configID uint) (*entity.StorageConfig, storage.Driver, error) {
	var row entity.StorageConfig
	if err := s.db.Where("id = ?", configID).First(&row).Error; err != nil {
		return nil, nil, fmt.Errorf("未找到文件关联的存储渠道 (id=%d)", configID)
	}
	drv, err := s.buildAndCacheDriver(&row)
	if err != nil {
		return nil, nil, err
	}
	return &row, drv, nil
}

func (s *ConfigService) buildAndCacheDriver(row *entity.StorageConfig) (storage.Driver, error) {
	cfg, err := s.toDriverConfig(row)
	if err != nil {
		return nil, err
	}
	return s.manager.GetDriver(cfg)
}

func (s *ConfigService) toDriverConfig(row *entity.StorageConfig) (storage.Config, error) {
	ak, err := secret.Decrypt(row.AccessKeyEncrypted, "")
	if err != nil {
		return storage.Config{}, fmt.Errorf("存储渠道「%s」凭据解密失败（可能因 APP_SECRET_KEY / JWT_SECRET 变更），请在「文件存储 -> 存储配置」中重新保存密钥后重试", row.Name)
	}
	sk, err := secret.Decrypt(row.SecretKeyEncrypted, "")
	if err != nil {
		return storage.Config{}, fmt.Errorf("存储渠道「%s」凭据解密失败（可能因 APP_SECRET_KEY / JWT_SECRET 变更），请在「文件存储 -> 存储配置」中重新保存密钥后重试", row.Name)
	}
	return storage.Config{
		ID:             row.ID,
		Version:        row.UpdatedAt.UnixNano(),
		Driver:         row.Driver,
		Preset:         row.Preset,
		Endpoint:       row.Endpoint,
		PublicEndpoint: row.PublicEndpoint,
		CustomDomain:   row.CustomDomain,
		Region:         row.Region,
		Bucket:         row.Bucket,
		BasePath:       row.BasePath,
		PathPrefix:     row.PathPrefix,
		UsePathStyle:   row.UsePathStyle,
		AccessKey:      ak,
		SecretKey:      sk,
	}, nil
}

type configUsageStat struct {
	count int64
	bytes int64
}

func (s *ConfigService) loadUsageStats(configs []entity.StorageConfig) map[uint]configUsageStat {
	out := make(map[uint]configUsageStat, len(configs))
	if len(configs) == 0 {
		return out
	}
	ids := make([]uint, 0, len(configs))
	for _, c := range configs {
		ids = append(ids, c.ID)
	}
	var rows []struct {
		ConfigID  uint
		FileCount int64
		UsedBytes int64
	}
	_ = s.db.Model(&entity.StorageFile{}).
		Select("config_id, COUNT(*) AS file_count, COALESCE(SUM(size), 0) AS used_bytes").
		Where("config_id IN ?", ids).
		Group("config_id").
		Scan(&rows).Error
	for _, r := range rows {
		out[r.ConfigID] = configUsageStat{count: r.FileCount, bytes: r.UsedBytes}
	}
	return out
}

func validateDriverFields(driver, endpoint, bucket, basePath string) error {
	switch strings.ToLower(strings.TrimSpace(driver)) {
	case storage.DriverLocal:
		if strings.TrimSpace(basePath) == "" {
			return errors.New("本地存储驱动必须填写存储根目录路径 (base_path)")
		}
	case storage.DriverS3:
		if strings.TrimSpace(bucket) == "" {
			return errors.New("S3 兼容存储必须填写存储桶名称 (bucket)")
		}
		if strings.TrimSpace(endpoint) == "" {
			return errors.New("S3 兼容存储必须填写服务端访问地址 (endpoint)")
		}
	default:
		return errors.New("不支持的存储驱动类型")
	}
	return nil
}

func toConfigRes(row entity.StorageConfig, fileCount, usedBytes int64) dto.ConfigRes {
	return dto.ConfigRes{
		ID:              row.ID,
		Name:            row.Name,
		Driver:          row.Driver,
		Preset:          row.Preset,
		Endpoint:        row.Endpoint,
		PublicEndpoint:  row.PublicEndpoint,
		CustomDomain:    row.CustomDomain,
		Region:          row.Region,
		Bucket:          row.Bucket,
		BasePath:        row.BasePath,
		PathPrefix:      row.PathPrefix,
		UsePathStyle:    row.UsePathStyle,
		AccessKeyMasked: row.AccessKeyMasked,
		SecretKeyMasked: row.SecretKeyMasked,
		IsDefault:       row.IsDefault,
		Status:          row.Status,
		MaxFileSizeMB:   row.MaxFileSizeMB,
		AllowedExts:     row.AllowedExts,
		Remark:          row.Remark,
		FileCount:       fileCount,
		UsedBytes:       usedBytes,
		CreatedAt:       row.CreatedAt,
		UpdatedAt:       row.UpdatedAt,
	}
}
