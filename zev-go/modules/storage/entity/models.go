package entity

// AllModels 返回 storage 子系统全部 GORM 数据模型
func AllModels() []any {
	return []any{
		&StorageConfig{},
		&StorageFolder{},
		&StorageFile{},
		&StorageTag{},
		&StorageFileTag{},
		&StorageUploadTask{},
	}
}
