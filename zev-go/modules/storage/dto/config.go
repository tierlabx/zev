package dto

import "time"

type ConfigListReq struct {
	Page     int    `form:"page,default=1"`
	PageSize int    `form:"pageSize,default=20"`
	Keyword  string `form:"keyword"`
	Driver   string `form:"driver"`
}

type ConfigCreateReq struct {
	Name           string `json:"name" binding:"required,max=100"`
	Driver         string `json:"driver" binding:"required,oneof=local s3"`
	Preset         string `json:"preset" binding:"omitempty,max=32"`
	Endpoint       string `json:"endpoint" binding:"omitempty,max=255"`
	PublicEndpoint string `json:"public_endpoint" binding:"omitempty,max=255"`
	CustomDomain   string `json:"custom_domain" binding:"omitempty,max=255"`
	Region         string `json:"region" binding:"omitempty,max=64"`
	Bucket         string `json:"bucket" binding:"omitempty,max=128"`
	BasePath       string `json:"base_path" binding:"omitempty,max=255"`
	PathPrefix     string `json:"path_prefix" binding:"omitempty,max=128"`
	UsePathStyle   bool   `json:"use_path_style"`
	AccessKey      string `json:"access_key"`
	SecretKey      string `json:"secret_key"`
	IsDefault      bool   `json:"is_default"`
	Status         int    `json:"status"`
	MaxFileSizeMB  int64  `json:"max_file_size_mb"`
	AllowedExts    string `json:"allowed_exts" binding:"omitempty,max=500"`
	Remark         string `json:"remark" binding:"omitempty,max=500"`
}

type ConfigUpdateReq struct {
	ID             uint   `json:"id" binding:"required"`
	Name           string `json:"name" binding:"required,max=100"`
	Driver         string `json:"driver" binding:"required,oneof=local s3"`
	Preset         string `json:"preset" binding:"omitempty,max=32"`
	Endpoint       string `json:"endpoint" binding:"omitempty,max=255"`
	PublicEndpoint string `json:"public_endpoint" binding:"omitempty,max=255"`
	CustomDomain   string `json:"custom_domain" binding:"omitempty,max=255"`
	Region         string `json:"region" binding:"omitempty,max=64"`
	Bucket         string `json:"bucket" binding:"omitempty,max=128"`
	BasePath       string `json:"base_path" binding:"omitempty,max=255"`
	PathPrefix     string `json:"path_prefix" binding:"omitempty,max=128"`
	UsePathStyle   bool   `json:"use_path_style"`
	AccessKey      string `json:"access_key"`
	SecretKey      string `json:"secret_key"`
	IsDefault      bool   `json:"is_default"`
	Status         int    `json:"status"`
	MaxFileSizeMB  int64  `json:"max_file_size_mb"`
	AllowedExts    string `json:"allowed_exts" binding:"omitempty,max=500"`
	Remark         string `json:"remark" binding:"omitempty,max=500"`
}

type ConfigRes struct {
	ID              uint      `json:"id"`
	Name            string    `json:"name"`
	Driver          string    `json:"driver"`
	Preset          string    `json:"preset"`
	Endpoint        string    `json:"endpoint"`
	PublicEndpoint  string    `json:"public_endpoint"`
	CustomDomain    string    `json:"custom_domain"`
	Region          string    `json:"region"`
	Bucket          string    `json:"bucket"`
	BasePath        string    `json:"base_path"`
	PathPrefix      string    `json:"path_prefix"`
	UsePathStyle    bool      `json:"use_path_style"`
	AccessKeyMasked string    `json:"access_key_masked"`
	SecretKeyMasked string    `json:"secret_key_masked"`
	IsDefault       bool      `json:"is_default"`
	Status          int       `json:"status"`
	MaxFileSizeMB   int64     `json:"max_file_size_mb"`
	AllowedExts     string    `json:"allowed_exts"`
	Remark          string    `json:"remark"`
	FileCount       int64     `json:"file_count"`
	UsedBytes       int64     `json:"used_bytes"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

type ConfigOptionRes struct {
	ID            uint   `json:"id"`
	Name          string `json:"name"`
	Driver        string `json:"driver"`
	Preset        string `json:"preset"`
	IsDefault     bool   `json:"is_default"`
	MaxFileSizeMB int64  `json:"max_file_size_mb"`
	AllowedExts   string `json:"allowed_exts"`
}

type ConfigPingRes struct {
	Reachable bool   `json:"reachable"`
	LatencyMs int64  `json:"latency_ms"`
	Message   string `json:"message"`
}

type ConfigCORSReq struct {
	AllowedOrigins []string `json:"allowed_origins"`
}
