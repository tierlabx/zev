package dto

import "time"

type TagCreateReq struct {
	Name  string `json:"name" binding:"required,max=64"`
	Color string `json:"color" binding:"omitempty,max=32"`
}

type TagUpdateReq struct {
	ID    uint   `json:"id" binding:"required"`
	Name  string `json:"name" binding:"required,max=64"`
	Color string `json:"color" binding:"omitempty,max=32"`
}

type TagRes struct {
	ID        uint      `json:"id"`
	Name      string    `json:"name"`
	Color     string    `json:"color"`
	FileCount int64     `json:"file_count"`
	CreatedAt time.Time `json:"created_at"`
}

type FileTagBindReq struct {
	FileIDs []uint `json:"file_ids" binding:"required,min=1"`
	TagIDs  []uint `json:"tag_ids"`
	Mode    string `json:"mode" binding:"omitempty,oneof=replace add remove"` // replace(默认) / add / remove
}
