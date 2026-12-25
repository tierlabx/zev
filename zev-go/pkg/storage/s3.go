package storage

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
	"github.com/aws/smithy-go"
)

// S3Driver 通用 S3 兼容对象存储驱动（统一支撑 RustFS / 阿里云 OSS / 腾讯云 COS / Cloudflare R2 / AWS S3）
type S3Driver struct {
	bucket        string
	client        *s3.Client
	presignClient *s3.PresignClient
	httpClient    *http.Client
	bucketReady   atomic.Bool
	bucketMu      sync.Mutex
}

// NewS3Driver 创建通用 S3 驱动；支持内网 Endpoint 与外网 PublicEndpoint 双客户端隔离，避免预签名 Host 不匹配
func NewS3Driver(cfg Config) (*S3Driver, error) {
	bucket := strings.TrimSpace(cfg.Bucket)
	if bucket == "" {
		return nil, errors.New("S3 存储桶 (Bucket) 不能为空")
	}
	endpoint := strings.TrimRight(strings.TrimSpace(cfg.Endpoint), "/")
	if endpoint == "" && cfg.Preset != PresetAWS {
		return nil, errors.New("S3 Endpoint 不能为空")
	}
	publicEndpoint := strings.TrimRight(strings.TrimSpace(cfg.PublicEndpoint), "/")
	if publicEndpoint == "" {
		publicEndpoint = endpoint
	}
	region := strings.TrimSpace(cfg.Region)
	if region == "" {
		region = "us-east-1"
	}

	creds := credentials.NewStaticCredentialsProvider(strings.TrimSpace(cfg.AccessKey), strings.TrimSpace(cfg.SecretKey), "")
	httpClient := &http.Client{Timeout: 60 * time.Second}

	buildClient := func(ep string) *s3.Client {
		opts := s3.Options{
			Region:                     region,
			Credentials:                creds,
			UsePathStyle:               cfg.UsePathStyle,
			HTTPClient:                 httpClient,
			RequestChecksumCalculation: aws.RequestChecksumCalculationWhenRequired,
			ResponseChecksumValidation: aws.ResponseChecksumValidationWhenRequired,
		}
		if ep != "" {
			opts.BaseEndpoint = aws.String(ep)
		}
		return s3.New(opts)
	}

	internalClient := buildClient(endpoint)
	externalClient := internalClient
	if publicEndpoint != endpoint {
		externalClient = buildClient(publicEndpoint)
	}

	return &S3Driver{
		bucket:        bucket,
		client:        internalClient,
		presignClient: s3.NewPresignClient(externalClient),
		httpClient:    httpClient,
	}, nil
}

func (d *S3Driver) DriverType() string {
	return DriverS3
}

func normalizeS3Key(key string) (string, error) {
	cleaned := strings.TrimSpace(strings.ReplaceAll(key, "\\", "/"))
	cleaned = strings.TrimPrefix(cleaned, "/")
	if cleaned == "" || strings.Contains(cleaned, "..") {
		return "", ErrInvalidKey
	}
	return cleaned, nil
}

func isS3NotFound(err error) bool {
	if err == nil {
		return false
	}
	var apiErr smithy.APIError
	if errors.As(err, &apiErr) {
		code := apiErr.ErrorCode()
		if code == "NotFound" || code == "NoSuchKey" || code == "NoSuchBucket" || code == "404" {
			return true
		}
	}
	var respErr interface{ HTTPStatusCode() int }
	if errors.As(err, &respErr) && respErr.HTTPStatusCode() == http.StatusNotFound {
		return true
	}
	return false
}

func isS3BucketAlreadyExists(err error) bool {
	if err == nil {
		return false
	}
	var apiErr smithy.APIError
	if errors.As(err, &apiErr) {
		code := apiErr.ErrorCode()
		if code == "BucketAlreadyOwnedByYou" || code == "BucketAlreadyExists" {
			return true
		}
	}
	return false
}

// ensureBucket 确保目标存储桶存在；首次写操作前校验并按需自动建桶，成功后通过 atomic.Bool 缓存免除额外 RTT
func (d *S3Driver) ensureBucket(ctx context.Context) error {
	if d.bucketReady.Load() {
		return nil
	}
	d.bucketMu.Lock()
	defer d.bucketMu.Unlock()
	if d.bucketReady.Load() {
		return nil
	}

	_, err := d.client.HeadBucket(ctx, &s3.HeadBucketInput{
		Bucket: aws.String(d.bucket),
	})
	if err == nil {
		d.bucketReady.Store(true)
		return nil
	}
	if !isS3NotFound(err) {
		return fmt.Errorf("检查存储桶 %q 状态失败: %w", d.bucket, err)
	}

	if _, createErr := d.client.CreateBucket(ctx, &s3.CreateBucketInput{
		Bucket: aws.String(d.bucket),
	}); createErr != nil && !isS3BucketAlreadyExists(createErr) {
		return fmt.Errorf("自动创建存储桶 %q 失败: %w", d.bucket, createErr)
	}
	d.bucketReady.Store(true)
	return nil
}

func (d *S3Driver) Put(ctx context.Context, key string, r io.Reader, size int64, opts PutOptions) (*ObjectInfo, error) {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return nil, err
	}
	// 必须在消费 io.Reader 前确认存储桶就绪
	if err := d.ensureBucket(ctx); err != nil {
		return nil, err
	}
	input := &s3.PutObjectInput{
		Bucket: aws.String(d.bucket),
		Key:    aws.String(cleanKey),
		Body:   r,
	}
	if size >= 0 {
		input.ContentLength = aws.Int64(size)
	}
	if opts.ContentType != "" {
		input.ContentType = aws.String(opts.ContentType)
	}
	if opts.ContentDisposition != "" {
		input.ContentDisposition = aws.String(opts.ContentDisposition)
	}

	out, err := d.client.PutObject(ctx, input)
	if err != nil {
		return nil, fmt.Errorf("上传对象到 S3 失败: %w", err)
	}
	return &ObjectInfo{
		Key:          cleanKey,
		Size:         size,
		ETag:         strings.Trim(aws.ToString(out.ETag), `"`),
		ContentType:  opts.ContentType,
		LastModified: time.Now(),
	}, nil
}

func (d *S3Driver) Get(ctx context.Context, key string) (io.ReadCloser, *ObjectInfo, error) {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return nil, nil, err
	}
	out, err := d.client.GetObject(ctx, &s3.GetObjectInput{
		Bucket: aws.String(d.bucket),
		Key:    aws.String(cleanKey),
	})
	if err != nil {
		if isS3NotFound(err) {
			return nil, nil, ErrNotFound
		}
		return nil, nil, err
	}
	var mod time.Time
	if out.LastModified != nil {
		mod = *out.LastModified
	}
	return out.Body, &ObjectInfo{
		Key:          cleanKey,
		Size:         aws.ToInt64(out.ContentLength),
		ETag:         strings.Trim(aws.ToString(out.ETag), `"`),
		ContentType:  aws.ToString(out.ContentType),
		LastModified: mod,
	}, nil
}

func (d *S3Driver) Delete(ctx context.Context, key string) error {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return err
	}
	_, err = d.client.DeleteObject(ctx, &s3.DeleteObjectInput{
		Bucket: aws.String(d.bucket),
		Key:    aws.String(cleanKey),
	})
	if isS3NotFound(err) {
		return nil
	}
	return err
}

func (d *S3Driver) Stat(ctx context.Context, key string) (*ObjectInfo, error) {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return nil, err
	}
	out, err := d.client.HeadObject(ctx, &s3.HeadObjectInput{
		Bucket: aws.String(d.bucket),
		Key:    aws.String(cleanKey),
	})
	if err != nil {
		if isS3NotFound(err) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	var mod time.Time
	if out.LastModified != nil {
		mod = *out.LastModified
	}
	return &ObjectInfo{
		Key:          cleanKey,
		Size:         aws.ToInt64(out.ContentLength),
		ETag:         strings.Trim(aws.ToString(out.ETag), `"`),
		ContentType:  aws.ToString(out.ContentType),
		LastModified: mod,
	}, nil
}

func (d *S3Driver) Ping(ctx context.Context) error {
	_, err := d.client.HeadBucket(ctx, &s3.HeadBucketInput{
		Bucket: aws.String(d.bucket),
	})
	if err == nil {
		d.bucketReady.Store(true)
		return nil
	}
	// 若存储桶不存在，尝试自动创建，便于 RustFS 首次接入零手动操作
	if isS3NotFound(err) {
		if _, createErr := d.client.CreateBucket(ctx, &s3.CreateBucketInput{
			Bucket: aws.String(d.bucket),
		}); createErr == nil || isS3BucketAlreadyExists(createErr) {
			d.bucketReady.Store(true)
			return nil
		}
	}
	return fmt.Errorf("连接存储桶 %q 失败: %w", d.bucket, err)
}

func (d *S3Driver) PresignPut(ctx context.Context, key string, opts PresignOptions) (string, error) {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return "", err
	}
	if err := d.ensureBucket(ctx); err != nil {
		return "", err
	}
	expire := opts.Expire
	if expire <= 0 {
		expire = 15 * time.Minute
	}
	input := &s3.PutObjectInput{
		Bucket: aws.String(d.bucket),
		Key:    aws.String(cleanKey),
	}
	if opts.ContentType != "" {
		input.ContentType = aws.String(opts.ContentType)
	}
	res, err := d.presignClient.PresignPutObject(ctx, input, s3.WithPresignExpires(expire))
	if err != nil {
		return "", err
	}
	return res.URL, nil
}

func (d *S3Driver) PresignGet(ctx context.Context, key string, opts PresignOptions) (string, error) {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return "", err
	}
	expire := opts.Expire
	if expire <= 0 {
		expire = 15 * time.Minute
	}
	input := &s3.GetObjectInput{
		Bucket: aws.String(d.bucket),
		Key:    aws.String(cleanKey),
	}
	if opts.ContentDisposition != "" {
		input.ResponseContentDisposition = aws.String(opts.ContentDisposition)
	}
	if opts.ContentType != "" {
		input.ResponseContentType = aws.String(opts.ContentType)
	}
	res, err := d.presignClient.PresignGetObject(ctx, input, s3.WithPresignExpires(expire))
	if err != nil {
		return "", err
	}
	return res.URL, nil
}

func (d *S3Driver) InitMultipart(ctx context.Context, key string, contentType string) (string, error) {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return "", err
	}
	if err := d.ensureBucket(ctx); err != nil {
		return "", err
	}
	input := &s3.CreateMultipartUploadInput{
		Bucket: aws.String(d.bucket),
		Key:    aws.String(cleanKey),
	}
	if contentType != "" {
		input.ContentType = aws.String(contentType)
	}
	out, err := d.client.CreateMultipartUpload(ctx, input)
	if err != nil {
		return "", err
	}
	return aws.ToString(out.UploadId), nil
}

func (d *S3Driver) PresignUploadPart(ctx context.Context, key, uploadID string, partNumber int32, expire time.Duration) (string, error) {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return "", err
	}
	if expire <= 0 {
		expire = 30 * time.Minute
	}
	res, err := d.presignClient.PresignUploadPart(ctx, &s3.UploadPartInput{
		Bucket:     aws.String(d.bucket),
		Key:        aws.String(cleanKey),
		UploadId:   aws.String(uploadID),
		PartNumber: aws.Int32(partNumber),
	}, s3.WithPresignExpires(expire))
	if err != nil {
		return "", err
	}
	return res.URL, nil
}

func (d *S3Driver) UploadPart(ctx context.Context, key, uploadID string, partNumber int32, r io.Reader, size int64) (string, error) {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return "", err
	}
	input := &s3.UploadPartInput{
		Bucket:     aws.String(d.bucket),
		Key:        aws.String(cleanKey),
		UploadId:   aws.String(uploadID),
		PartNumber: aws.Int32(partNumber),
		Body:       r,
	}
	if size >= 0 {
		input.ContentLength = aws.Int64(size)
	}
	out, err := d.client.UploadPart(ctx, input)
	if err != nil {
		return "", err
	}
	return strings.Trim(aws.ToString(out.ETag), `"`), nil
}

func (d *S3Driver) CompleteMultipart(ctx context.Context, key, uploadID string, parts []CompletedPart) (*ObjectInfo, error) {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return nil, err
	}
	if len(parts) == 0 {
		return nil, errors.New("合并分片列表不能为空")
	}

	sorted := make([]CompletedPart, len(parts))
	copy(sorted, parts)
	sort.Slice(sorted, func(i, j int) bool {
		return sorted[i].PartNumber < sorted[j].PartNumber
	})

	completed := make([]types.CompletedPart, 0, len(sorted))
	for _, p := range sorted {
		etag := strings.TrimSpace(p.ETag)
		if etag != "" && !strings.HasPrefix(etag, `"`) {
			etag = `"` + etag + `"`
		}
		pn := p.PartNumber
		completed = append(completed, types.CompletedPart{
			PartNumber: &pn,
			ETag:       aws.String(etag),
		})
	}

	out, err := d.client.CompleteMultipartUpload(ctx, &s3.CompleteMultipartUploadInput{
		Bucket:   aws.String(d.bucket),
		Key:      aws.String(cleanKey),
		UploadId: aws.String(uploadID),
		MultipartUpload: &types.CompletedMultipartUpload{
			Parts: completed,
		},
	})
	if err != nil {
		return nil, fmt.Errorf("合并 S3 分片失败: %w", err)
	}

	var totalSize int64
	if stat, statErr := d.Stat(ctx, cleanKey); statErr == nil && stat != nil {
		totalSize = stat.Size
	}

	return &ObjectInfo{
		Key:          cleanKey,
		Size:         totalSize,
		ETag:         strings.Trim(aws.ToString(out.ETag), `"`),
		LastModified: time.Now(),
	}, nil
}

func (d *S3Driver) AbortMultipart(ctx context.Context, key, uploadID string) error {
	cleanKey, err := normalizeS3Key(key)
	if err != nil {
		return err
	}
	_, err = d.client.AbortMultipartUpload(ctx, &s3.AbortMultipartUploadInput{
		Bucket:   aws.String(d.bucket),
		Key:      aws.String(cleanKey),
		UploadId: aws.String(uploadID),
	})
	if isS3NotFound(err) {
		return nil
	}
	return err
}

func (d *S3Driver) ConfigureCORS(ctx context.Context, allowedOrigins []string) error {
	origins := make([]string, 0, len(allowedOrigins))
	for _, o := range allowedOrigins {
		if trimmed := strings.TrimSpace(o); trimmed != "" {
			origins = append(origins, trimmed)
		}
	}
	if len(origins) == 0 {
		origins = []string{"*"}
	}
	if err := d.ensureBucket(ctx); err != nil {
		return err
	}

	_, err := d.client.PutBucketCors(ctx, &s3.PutBucketCorsInput{
		Bucket: aws.String(d.bucket),
		CORSConfiguration: &types.CORSConfiguration{
			CORSRules: []types.CORSRule{
				{
					AllowedOrigins: origins,
					AllowedMethods: []string{"GET", "PUT", "POST", "HEAD"},
					AllowedHeaders: []string{"*"},
					ExposeHeaders:  []string{"ETag", "Content-Length", "Content-Range"},
					MaxAgeSeconds:  aws.Int32(3600),
				},
			},
		},
	})
	if err != nil {
		return fmt.Errorf("配置存储桶 CORS 失败: %w", err)
	}
	return nil
}
