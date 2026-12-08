package dto

import "time"

type FolderCreateReq struct {
	ParentID uint   `json:"parent_id"`
	Name     string `json:"name" binding:"required,max=120"`
	Sort     int    `json:"sort"`
}

type FolderUpdateReq struct {
	ID   uint   `json:"id" binding:"required"`
	Name string `json:"name" binding:"required,max=120"`
	Sort int    `json:"sort"`
}

type FolderMoveReq struct {
	ID       uint `json:"id" binding:"required"`
	ParentID uint `json:"parent_id"`
}

type FolderNodeRes struct {
	ID        uint             `json:"id"`
	ParentID  uint             `json:"parent_id"`
	Name      string           `json:"name"`
	Path      string           `json:"path"`
	Sort      int              `json:"sort"`
	FileCount int64            `json:"file_count"`
	CreatedAt time.Time        `json:"created_at"`
	Children  []*FolderNodeRes `json:"children"`
}
