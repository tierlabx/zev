package dto

type UploadedPartInfo struct {
	PartNumber int32  `json:"part_number"`
	ETag       string `json:"etag"`
	Size       int64  `json:"size"`
}

type UploadInitReq struct {
	FileName   string `json:"file_name" binding:"required,max=255"`
	FileSize   int64  `json:"file_size" binding:"required,min=1"`
	MimeType   string `json:"mime_type"`
	FileSHA256 string `json:"file_sha256" binding:"omitempty,len=64"`
	FolderID   uint   `json:"folder_id"`
	ConfigID   uint   `json:"config_id"`
	ChunkSize  int64  `json:"chunk_size"`
	Visibility string `json:"visibility" binding:"omitempty,oneof=private public dept"`
	BizType    string `json:"biz_type" binding:"omitempty,max=64"`
	BizID      string `json:"biz_id" binding:"omitempty,max=64"`
}

type UploadInitRes struct {
	InstantMatched bool               `json:"instant_matched"`
	InstantFile    *FileRes           `json:"instant_file,omitempty"`
	TaskUUID       string             `json:"task_uuid"`
	UploadMode     string             `json:"upload_mode"` // s3_presign / local_backend
	ChunkSize      int64              `json:"chunk_size"`
	TotalParts     int                `json:"total_parts"`
	UploadedParts  []UploadedPartInfo `json:"uploaded_parts"`
	Resumed        bool               `json:"resumed"`
}

type UploadPartURLsReq struct {
	TaskUUID    string  `json:"task_uuid" binding:"required"`
	PartNumbers []int32 `json:"part_numbers" binding:"required,min=1,max=100"`
}

type UploadPartURLItem struct {
	PartNumber int32  `json:"part_number"`
	URL        string `json:"url"`
}

type UploadPartURLsRes struct {
	UploadMode string              `json:"upload_mode"`
	Parts      []UploadPartURLItem `json:"parts"`
}

type UploadReportPartReq struct {
	TaskUUID   string `json:"task_uuid" binding:"required"`
	PartNumber int32  `json:"part_number" binding:"required,min=1"`
	ETag       string `json:"etag" binding:"required"`
	Size       int64  `json:"size"`
}

type UploadCompleteReq struct {
	TaskUUID string             `json:"task_uuid" binding:"required"`
	Parts    []UploadedPartInfo `json:"parts"`
}

type UploadAbortReq struct {
	TaskUUID string `json:"task_uuid" binding:"required"`
}
