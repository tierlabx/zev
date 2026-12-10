package entity

import "gorm.io/gorm"

// StorageFile 文件元数据表（绑定上传时的 ConfigID 与 ObjectKey，支持跨渠道读取与回收站软删）
type StorageFile struct {
	gorm.Model
	FolderID       uint    `gorm:"default:0;index" json:"folder_id"`
	ConfigID       uint    `gorm:"not null;index:idx_storage_files_cfg_obj" json:"config_id"`
	Name           string  `gorm:"size:255;not null" json:"name"`
	Ext            string  `gorm:"size:32;index" json:"ext"`
	MimeType       string  `gorm:"size:128" json:"mime_type"`
	Category       string  `gorm:"size:32;not null;default:'other';index" json:"category"` // image / video / audio / document / archive / code / other
	Size           int64   `gorm:"not null;default:0" json:"size"`
	SHA256         string  `gorm:"size:64;index:idx_storage_files_sha_size" json:"sha256"`
	Bucket         string  `gorm:"size:128" json:"bucket"`
	ObjectKey      string  `gorm:"size:512;not null;index:idx_storage_files_cfg_obj" json:"object_key"`
	ThumbObjectKey string  `gorm:"size:512;index" json:"thumb_object_key"`
	Duration       float64 `gorm:"default:0" json:"duration"`
	Visibility     string  `gorm:"size:16;not null;default:'private';index" json:"visibility"` // private / public / dept
	BizType        string  `gorm:"size:64;index" json:"biz_type"`
	BizID          string  `gorm:"size:64;index" json:"biz_id"`
	DeptID         uint    `gorm:"default:0;index" json:"dept_id"`
	CreatedBy      uint    `gorm:"default:0;index" json:"created_by"`
}

func (StorageFile) TableName() string {
	return "storage_files"
}
