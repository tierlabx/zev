package dto

import "time"

type FileListReq struct {
	Page        int    `form:"page,default=1"`
	PageSize    int    `form:"pageSize,default=24"`
	FolderID    *uint  `form:"folderId"`
	Keyword     string `form:"keyword"`
	Category    string `form:"category"`
	TagIDs      string `form:"tagIds"` // 逗号分隔标签 ID
	ConfigID    uint   `form:"configId"`
	Visibility  string `form:"visibility"`
	BizType     string `form:"bizType"`
	OnlyTrashed bool   `form:"onlyTrashed"`
	SortBy      string `form:"sortBy"`    // created_at / size / name
	SortOrder   string `form:"sortOrder"` // asc / desc
}

type FileCheckHashReq struct {
	SHA256     string `json:"sha256" binding:"required,len=64"`
	Size       int64  `json:"size" binding:"required,min=0"`
	FileName   string `json:"file_name" binding:"required,max=255"`
	MimeType   string `json:"mime_type"`
	FolderID   uint   `json:"folder_id"`
	ConfigID   uint   `json:"config_id"`
	Visibility string `json:"visibility" binding:"omitempty,oneof=private public dept"`
	BizType    string `json:"biz_type" binding:"omitempty,max=64"`
	BizID      string `json:"biz_id" binding:"omitempty,max=64"`
}

type FileCheckHashRes struct {
	Matched bool     `json:"matched"`
	File    *FileRes `json:"file,omitempty"`
}

type FileTagBrief struct {
	ID    uint   `json:"id"`
	Name  string `json:"name"`
	Color string `json:"color"`
}

type FileRes struct {
	ID          uint           `json:"id"`
	FolderID    uint           `json:"folder_id"`
	FolderName  string         `json:"folder_name"`
	ConfigID    uint           `json:"config_id"`
	ConfigName  string         `json:"config_name"`
	Driver      string         `json:"driver"`
	Name        string         `json:"name"`
	Ext         string         `json:"ext"`
	MimeType    string         `json:"mime_type"`
	Category    string         `json:"category"`
	Size        int64          `json:"size"`
	SHA256      string         `json:"sha256"`
	Bucket      string         `json:"bucket"`
	ObjectKey   string         `json:"object_key"`
	Visibility  string         `json:"visibility"`
	BizType     string         `json:"biz_type"`
	BizID       string         `json:"biz_id"`
	CreatedBy   uint           `json:"created_by"`
	Tags        []FileTagBrief `json:"tags"`
	PreviewURL  string         `json:"preview_url"`
	DownloadURL string         `json:"download_url"`
	ThumbURL    string         `json:"thumb_url"`
	Duration    float64        `json:"duration"`
	CreatedAt   time.Time      `json:"created_at"`
	UpdatedAt   time.Time      `json:"updated_at"`
	DeletedAt   *time.Time     `json:"deleted_at,omitempty"`
}

type FileRenameReq struct {
	ID   uint   `json:"id" binding:"required"`
	Name string `json:"name" binding:"required,max=255"`
}

type FileMoveReq struct {
	IDs      []uint `json:"ids" binding:"required,min=1"`
	FolderID uint   `json:"folder_id"`
}

type FileVisibilityReq struct {
	IDs        []uint `json:"ids" binding:"required,min=1"`
	Visibility string `json:"visibility" binding:"required,oneof=private public dept"`
}

type FileBatchIDsReq struct {
	IDs []uint `json:"ids" binding:"required,min=1"`
}

type FileAccessURLRes struct {
	URL       string `json:"url"`
	ExpiresIn int64  `json:"expires_in"`
}
