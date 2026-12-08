package storage

import (
	"context"
	"crypto/md5"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

const multipartTempDir = ".multipart"

// LocalDriver 基于本地磁盘目录实现的存储驱动（支持原子写入、Range 读取与分片合并）
type LocalDriver struct {
	baseAbs string
}

// NewLocalDriver 创建本地存储驱动并确保根目录可访问
func NewLocalDriver(basePath string) (*LocalDriver, error) {
	trimmed := strings.TrimSpace(basePath)
	if trimmed == "" {
		trimmed = "./storage_data"
	}
	abs, err := filepath.Abs(trimmed)
	if err != nil {
		return nil, fmt.Errorf("解析本地存储根目录失败: %w", err)
	}
	if err := os.MkdirAll(abs, 0o755); err != nil {
		return nil, fmt.Errorf("创建本地存储根目录失败: %w", err)
	}
	return &LocalDriver{baseAbs: abs}, nil
}

func (d *LocalDriver) DriverType() string {
	return DriverLocal
}

// resolveKeyPath 将对象键安全映射至 baseAbs 下的本地绝对路径，阻断路径穿越与特殊目录名
func (d *LocalDriver) resolveKeyPath(key string) (string, error) {
	cleaned := strings.TrimSpace(strings.ReplaceAll(key, "\\", "/"))
	cleaned = strings.TrimPrefix(cleaned, "/")
	if cleaned == "" {
		return "", ErrInvalidKey
	}
	segments := strings.Split(cleaned, "/")
	for _, seg := range segments {
		if seg == "" || seg == "." || seg == ".." || seg == multipartTempDir {
			return "", ErrInvalidKey
		}
	}
	full := filepath.Join(append([]string{d.baseAbs}, segments...)...)
	rel, err := filepath.Rel(d.baseAbs, full)
	if err != nil || rel == "." || strings.HasPrefix(rel, "..") {
		return "", ErrInvalidKey
	}
	return full, nil
}

func sanitizeUploadID(uploadID string) (string, error) {
	id := strings.TrimSpace(uploadID)
	if id == "" || len(id) > 128 {
		return "", errors.New("非法的 upload_id")
	}
	for _, ch := range id {
		if !((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9') || ch == '-' || ch == '_') {
			return "", errors.New("非法的 upload_id 字符")
		}
	}
	return id, nil
}

func (d *LocalDriver) Put(ctx context.Context, key string, r io.Reader, size int64, opts PutOptions) (*ObjectInfo, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	targetPath, err := d.resolveKeyPath(key)
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(filepath.Dir(targetPath), 0o755); err != nil {
		return nil, err
	}

	tmpFile, err := os.CreateTemp(filepath.Dir(targetPath), ".zev-put-*")
	if err != nil {
		return nil, err
	}
	tmpPath := tmpFile.Name()
	cleanupTmp := true
	defer func() {
		if cleanupTmp {
			_ = os.Remove(tmpPath)
		}
	}()

	hasher := md5.New()
	written, err := io.Copy(io.MultiWriter(tmpFile, hasher), r)
	if closeErr := tmpFile.Close(); err == nil && closeErr != nil {
		err = closeErr
	}
	if err != nil {
		return nil, err
	}
	if size >= 0 && written != size {
		return nil, fmt.Errorf("写入大小不匹配: expected=%d actual=%d", size, written)
	}
	if err := os.Rename(tmpPath, targetPath); err != nil {
		return nil, err
	}
	cleanupTmp = false

	stat, _ := os.Stat(targetPath)
	modTime := time.Now()
	if stat != nil {
		modTime = stat.ModTime()
	}
	return &ObjectInfo{
		Key:          strings.TrimPrefix(strings.ReplaceAll(key, "\\", "/"), "/"),
		Size:         written,
		ETag:         hex.EncodeToString(hasher.Sum(nil)),
		ContentType:  opts.ContentType,
		LastModified: modTime,
	}, nil
}

func (d *LocalDriver) Get(ctx context.Context, key string) (io.ReadCloser, *ObjectInfo, error) {
	if err := ctx.Err(); err != nil {
		return nil, nil, err
	}
	targetPath, err := d.resolveKeyPath(key)
	if err != nil {
		return nil, nil, err
	}
	f, err := os.Open(targetPath)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, nil, ErrNotFound
		}
		return nil, nil, err
	}
	stat, err := f.Stat()
	if err != nil {
		_ = f.Close()
		return nil, nil, err
	}
	if stat.IsDir() {
		_ = f.Close()
		return nil, nil, ErrNotFound
	}
	return f, &ObjectInfo{
		Key:          strings.TrimPrefix(strings.ReplaceAll(key, "\\", "/"), "/"),
		Size:         stat.Size(),
		LastModified: stat.ModTime(),
	}, nil
}

func (d *LocalDriver) Delete(ctx context.Context, key string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	targetPath, err := d.resolveKeyPath(key)
	if err != nil {
		return err
	}
	if err := os.Remove(targetPath); err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}
		return err
	}
	// 删除成功后自底向上清理空父目录，避免长期积累大量空日期目录
	dir := filepath.Dir(targetPath)
	for dir != d.baseAbs && strings.HasPrefix(dir, d.baseAbs+string(filepath.Separator)) {
		entries, err := os.ReadDir(dir)
		if err != nil || len(entries) > 0 {
			break
		}
		if err := os.Remove(dir); err != nil {
			break
		}
		dir = filepath.Dir(dir)
	}
	return nil
}

func (d *LocalDriver) Stat(ctx context.Context, key string) (*ObjectInfo, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	targetPath, err := d.resolveKeyPath(key)
	if err != nil {
		return nil, err
	}
	stat, err := os.Stat(targetPath)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if stat.IsDir() {
		return nil, ErrNotFound
	}
	return &ObjectInfo{
		Key:          strings.TrimPrefix(strings.ReplaceAll(key, "\\", "/"), "/"),
		Size:         stat.Size(),
		LastModified: stat.ModTime(),
	}, nil
}

func (d *LocalDriver) Ping(ctx context.Context) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	if err := os.MkdirAll(d.baseAbs, 0o755); err != nil {
		return err
	}
	probe, err := os.CreateTemp(d.baseAbs, ".zev-ping-*")
	if err != nil {
		return fmt.Errorf("本地存储目录不可写: %w", err)
	}
	name := probe.Name()
	_ = probe.Close()
	_ = os.Remove(name)
	return nil
}

func (d *LocalDriver) PresignPut(context.Context, string, PresignOptions) (string, error) {
	return "", ErrPresignUnsupported
}

func (d *LocalDriver) PresignGet(context.Context, string, PresignOptions) (string, error) {
	return "", ErrPresignUnsupported
}

func (d *LocalDriver) InitMultipart(ctx context.Context, key string, _ string) (string, error) {
	if err := ctx.Err(); err != nil {
		return "", err
	}
	if _, err := d.resolveKeyPath(key); err != nil {
		return "", err
	}
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	uploadID := hex.EncodeToString(buf)
	dir := filepath.Join(d.baseAbs, multipartTempDir, uploadID)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	return uploadID, nil
}

func (d *LocalDriver) PresignUploadPart(context.Context, string, string, int32, time.Duration) (string, error) {
	return "", ErrPresignUnsupported
}

func (d *LocalDriver) UploadPart(ctx context.Context, key, uploadID string, partNumber int32, r io.Reader, size int64) (string, error) {
	if err := ctx.Err(); err != nil {
		return "", err
	}
	if _, err := d.resolveKeyPath(key); err != nil {
		return "", err
	}
	if partNumber <= 0 {
		return "", errors.New("分片号必须大于 0")
	}
	cleanID, err := sanitizeUploadID(uploadID)
	if err != nil {
		return "", err
	}
	partDir := filepath.Join(d.baseAbs, multipartTempDir, cleanID)
	if _, err := os.Stat(partDir); err != nil {
		return "", fmt.Errorf("分片任务目录不存在: %w", err)
	}

	partPath := filepath.Join(partDir, fmt.Sprintf("part-%05d", partNumber))
	tmpFile, err := os.CreateTemp(partDir, ".part-tmp-*")
	if err != nil {
		return "", err
	}
	tmpPath := tmpFile.Name()
	cleanup := true
	defer func() {
		if cleanup {
			_ = os.Remove(tmpPath)
		}
	}()

	hasher := md5.New()
	written, err := io.Copy(io.MultiWriter(tmpFile, hasher), r)
	if closeErr := tmpFile.Close(); err == nil && closeErr != nil {
		err = closeErr
	}
	if err != nil {
		return "", err
	}
	if size >= 0 && written != size {
		return "", fmt.Errorf("分片大小不匹配: expected=%d actual=%d", size, written)
	}
	if err := os.Rename(tmpPath, partPath); err != nil {
		return "", err
	}
	cleanup = false
	return hex.EncodeToString(hasher.Sum(nil)), nil
}

func (d *LocalDriver) CompleteMultipart(ctx context.Context, key, uploadID string, parts []CompletedPart) (*ObjectInfo, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	targetPath, err := d.resolveKeyPath(key)
	if err != nil {
		return nil, err
	}
	cleanID, err := sanitizeUploadID(uploadID)
	if err != nil {
		return nil, err
	}
	if len(parts) == 0 {
		return nil, errors.New("合并分片列表不能为空")
	}

	sortedParts := make([]CompletedPart, len(parts))
	copy(sortedParts, parts)
	sort.Slice(sortedParts, func(i, j int) bool {
		return sortedParts[i].PartNumber < sortedParts[j].PartNumber
	})

	if err := os.MkdirAll(filepath.Dir(targetPath), 0o755); err != nil {
		return nil, err
	}
	tmpFile, err := os.CreateTemp(filepath.Dir(targetPath), ".zev-merge-*")
	if err != nil {
		return nil, err
	}
	tmpPath := tmpFile.Name()
	cleanup := true
	defer func() {
		if cleanup {
			_ = os.Remove(tmpPath)
		}
	}()

	partDir := filepath.Join(d.baseAbs, multipartTempDir, cleanID)
	hasher := md5.New()
	var totalSize int64
	for _, p := range sortedParts {
		if err := ctx.Err(); err != nil {
			_ = tmpFile.Close()
			return nil, err
		}
		partPath := filepath.Join(partDir, fmt.Sprintf("part-%05d", p.PartNumber))
		pf, err := os.Open(partPath)
		if err != nil {
			_ = tmpFile.Close()
			return nil, fmt.Errorf("读取分片 %d 失败: %w", p.PartNumber, err)
		}
		n, copyErr := io.Copy(io.MultiWriter(tmpFile, hasher), pf)
		_ = pf.Close()
		if copyErr != nil {
			_ = tmpFile.Close()
			return nil, copyErr
		}
		totalSize += n
	}

	if err := tmpFile.Close(); err != nil {
		return nil, err
	}
	if err := os.Rename(tmpPath, targetPath); err != nil {
		return nil, err
	}
	cleanup = false

	// 合并成功后清理分片临时目录
	_ = os.RemoveAll(partDir)

	return &ObjectInfo{
		Key:          strings.TrimPrefix(strings.ReplaceAll(key, "\\", "/"), "/"),
		Size:         totalSize,
		ETag:         hex.EncodeToString(hasher.Sum(nil)),
		LastModified: time.Now(),
	}, nil
}

func (d *LocalDriver) AbortMultipart(_ context.Context, _ string, uploadID string) error {
	cleanID, err := sanitizeUploadID(uploadID)
	if err != nil {
		return err
	}
	partDir := filepath.Join(d.baseAbs, multipartTempDir, cleanID)
	return os.RemoveAll(partDir)
}

func (d *LocalDriver) ConfigureCORS(context.Context, []string) error {
	return nil
}
