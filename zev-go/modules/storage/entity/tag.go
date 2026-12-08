package entity

import "gorm.io/gorm"

// StorageTag 文件标签定义表
type StorageTag struct {
	gorm.Model
	Name      string `gorm:"size:64;not null;uniqueIndex:idx_storage_tags_name" json:"name"`
	Color     string `gorm:"size:32;default:'zinc'" json:"color"`
	DeptID    uint   `gorm:"default:0;index" json:"dept_id"`
	CreatedBy uint   `gorm:"default:0;index" json:"created_by"`
}

func (StorageTag) TableName() string {
	return "storage_tags"
}

// StorageFileTag 文件与标签多对多关联表
type StorageFileTag struct {
	FileID uint `gorm:"primaryKey" json:"file_id"`
	TagID  uint `gorm:"primaryKey;index" json:"tag_id"`
}

func (StorageFileTag) TableName() string {
	return "storage_file_tags"
}
