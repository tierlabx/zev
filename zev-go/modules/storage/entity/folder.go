package entity

import "gorm.io/gorm"

// StorageFolder 虚拟文件夹树（仅元数据操作，重命名与移动无需搬迁底层对象）
type StorageFolder struct {
	gorm.Model
	ParentID  uint   `gorm:"default:0;index" json:"parent_id"`
	Name      string `gorm:"size:120;not null" json:"name"`
	Path      string `gorm:"size:512;not null;index" json:"path"` // 物化路径，例如 /1/3/
	Sort      int    `gorm:"default:0" json:"sort"`
	DeptID    uint   `gorm:"default:0;index" json:"dept_id"`
	CreatedBy uint   `gorm:"default:0;index" json:"created_by"`
}

func (StorageFolder) TableName() string {
	return "storage_folders"
}
