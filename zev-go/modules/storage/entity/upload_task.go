package entity

import (
	"time"

	"gorm.io/gorm"
)

// StorageUploadTask 分片上传与断点续传任务状态机表
type StorageUploadTask struct {
	gorm.Model
	TaskUUID      string    `gorm:"size:64;not null;uniqueIndex" json:"task_uuid"`
	ConfigID      uint      `gorm:"not null;index" json:"config_id"`
	FolderID      uint      `gorm:"default:0" json:"folder_id"`
	UploadID      string    `gorm:"size:255;not null" json:"upload_id"`
	ObjectKey     string    `gorm:"size:512;not null" json:"object_key"`
	FileName      string    `gorm:"size:255;not null" json:"file_name"`
	FileSize      int64     `gorm:"not null" json:"file_size"`
	MimeType      string    `gorm:"size:128" json:"mime_type"`
	FileSHA256    string    `gorm:"size:64;index" json:"file_sha256"`
	ChunkSize     int64     `gorm:"not null" json:"chunk_size"`
	TotalParts    int       `gorm:"not null" json:"total_parts"`
	UploadedParts string    `gorm:"type:text;default:'[]'" json:"uploaded_parts"` // JSON: [{"part_number":1,"etag":"...","size":...}]
	Visibility    string    `gorm:"size:16;default:'private'" json:"visibility"`
	BizType       string    `gorm:"size:64" json:"biz_type"`
	BizID         string    `gorm:"size:64" json:"biz_id"`
	Status        string    `gorm:"size:20;not null;default:'uploading';index" json:"status"` // uploading / completed / aborted / expired
	ExpiresAt     time.Time `gorm:"index" json:"expires_at"`
	DeptID        uint      `gorm:"default:0;index" json:"dept_id"`
	CreatedBy     uint      `gorm:"default:0;index" json:"created_by"`
}

func (StorageUploadTask) TableName() string {
	return "storage_upload_tasks"
}
