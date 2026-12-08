package storage

import (
	"context"
	"errors"
	"io"
	"time"
)

const (
	DriverLocal = "local"
	DriverS3    = "s3"

	PresetLocal  = "local"
	PresetRustFS = "rustfs"
	PresetOSS    = "oss"
	PresetCOS    = "cos"
	PresetR2     = "r2"
	PresetAWS    = "aws"
	PresetCustom = "custom"
)

var (
	// ErrPresignUnsupported 表示当前存储驱动不支持客户端直传预签名（如 local 驱动需走服务端中转）
	ErrPresignUnsupported = errors.New("当前存储驱动不支持直传预签名")
	// ErrNotFound 表示底层存储对象不存在
	ErrNotFound = errors.New("存储对象不存在")
	// ErrInvalidKey 表示对象键非法或存在路径穿越风险
	ErrInvalidKey = errors.New("非法的对象存储键路径")
)

// Config 描述一个存储驱动实例所需的完整运行时配置
type Config struct {
	ID             uint
	Version        int64
	Driver         string
	Preset         string
	Endpoint       string
	PublicEndpoint string
	CustomDomain   string
	Region         string
	Bucket         string
	BasePath       string
	PathPrefix     string
	UsePathStyle   bool
	AccessKey      string
	SecretKey      string
}

// PutOptions 单文件写入选项
type PutOptions struct {
	ContentType        string
	ContentDisposition string
}

// PresignOptions 预签名 URL 生成选项
type PresignOptions struct {
	Expire             time.Duration
	ContentType        string
	ContentDisposition string
}

// ObjectInfo 存储对象基础元信息
type ObjectInfo struct {
	Key          string
	Size         int64
	ETag         string
	ContentType  string
	LastModified time.Time
}

// CompletedPart 分片合并时所需的已上传分片描述
type CompletedPart struct {
	PartNumber int32
	ETag       string
}

// Driver 定义统一的对象存储驱动能力接口（local 与通用 S3 驱动共享）
type Driver interface {
	DriverType() string
	Put(ctx context.Context, key string, r io.Reader, size int64, opts PutOptions) (*ObjectInfo, error)
	Get(ctx context.Context, key string) (io.ReadCloser, *ObjectInfo, error)
	Delete(ctx context.Context, key string) error
	Stat(ctx context.Context, key string) (*ObjectInfo, error)
	Ping(ctx context.Context) error
	PresignPut(ctx context.Context, key string, opts PresignOptions) (string, error)
	PresignGet(ctx context.Context, key string, opts PresignOptions) (string, error)
	InitMultipart(ctx context.Context, key string, contentType string) (string, error)
	PresignUploadPart(ctx context.Context, key, uploadID string, partNumber int32, expire time.Duration) (string, error)
	UploadPart(ctx context.Context, key, uploadID string, partNumber int32, r io.Reader, size int64) (string, error)
	CompleteMultipart(ctx context.Context, key, uploadID string, parts []CompletedPart) (*ObjectInfo, error)
	AbortMultipart(ctx context.Context, key, uploadID string) error
	ConfigureCORS(ctx context.Context, allowedOrigins []string) error
}
