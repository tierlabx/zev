package entity

import "gorm.io/gorm"

// StorageConfig 对象存储与本地存储渠道配置表
type StorageConfig struct {
	gorm.Model
	Name               string `gorm:"size:100;not null;uniqueIndex:idx_storage_configs_name" json:"name"`
	Driver             string `gorm:"size:32;not null;index" json:"driver"`           // local / s3
	Preset             string `gorm:"size:32;not null;default:'local'" json:"preset"` // local / rustfs / oss / cos / r2 / aws / custom
	Endpoint           string `gorm:"size:255" json:"endpoint"`
	PublicEndpoint     string `gorm:"size:255" json:"public_endpoint"`
	CustomDomain       string `gorm:"size:255" json:"custom_domain"`
	Region             string `gorm:"size:64" json:"region"`
	Bucket             string `gorm:"size:128" json:"bucket"`
	BasePath           string `gorm:"size:255" json:"base_path"`
	PathPrefix         string `gorm:"size:128" json:"path_prefix"`
	UsePathStyle       bool   `gorm:"default:true" json:"use_path_style"`
	AccessKeyEncrypted string `gorm:"type:text" json:"-"`
	AccessKeyMasked    string `gorm:"size:64" json:"access_key_masked"`
	SecretKeyEncrypted string `gorm:"type:text" json:"-"`
	SecretKeyMasked    string `gorm:"size:64" json:"secret_key_masked"`
	IsDefault          bool   `gorm:"default:false;index" json:"is_default"`
	Status             int    `gorm:"default:0;index" json:"status"` // 0:启用 1:禁用
	MaxFileSizeMB      int64  `gorm:"default:500" json:"max_file_size_mb"`
	AllowedExts        string `gorm:"size:500" json:"allowed_exts"` // 逗号分隔，空表示不限制
	Remark             string `gorm:"size:500" json:"remark"`
	DeptID             uint   `gorm:"default:0;index" json:"dept_id"`
	CreatedBy          uint   `gorm:"default:0;index" json:"created_by"`
}

func (StorageConfig) TableName() string {
	return "storage_configs"
}
