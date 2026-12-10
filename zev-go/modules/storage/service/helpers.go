package service

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"zev-go/modules/storage/entity"
	"zev-go/pkg/datascope"
	"zev-go/pkg/secret"

	"gorm.io/gorm"
)

var (
	imageExts    = map[string]bool{".png": true, ".jpg": true, ".jpeg": true, ".gif": true, ".webp": true, ".svg": true, ".bmp": true, ".ico": true, ".avif": true}
	videoExts    = map[string]bool{".mp4": true, ".webm": true, ".mov": true, ".mkv": true, ".avi": true, ".m4v": true}
	audioExts    = map[string]bool{".mp3": true, ".wav": true, ".ogg": true, ".flac": true, ".aac": true, ".m4a": true}
	documentExts = map[string]bool{".pdf": true, ".doc": true, ".docx": true, ".xls": true, ".xlsx": true, ".ppt": true, ".pptx": true, ".txt": true, ".md": true, ".csv": true, ".rtf": true}
	archiveExts  = map[string]bool{".zip": true, ".tar": true, ".gz": true, ".tgz": true, ".7z": true, ".rar": true, ".bz2": true}
	codeExts     = map[string]bool{".json": true, ".yaml": true, ".yml": true, ".xml": true, ".go": true, ".ts": true, ".tsx": true, ".js": true, ".jsx": true, ".py": true, ".sql": true, ".sh": true, ".css": true, ".html": true, ".toml": true}
)

func normalizePagination(page, pageSize, defaultSize int) (int, int) {
	if page <= 0 {
		page = 1
	}
	if pageSize <= 0 {
		pageSize = defaultSize
	}
	if pageSize > 200 {
		pageSize = 200
	}
	return page, pageSize
}

func randomHex(nBytes int) string {
	buf := make([]byte, nBytes)
	_, _ = rand.Read(buf)
	return hex.EncodeToString(buf)
}

// DetectCategory 根据扩展名与 MIME 类型推断文件分类
func DetectCategory(ext, mime string) string {
	e := strings.ToLower(strings.TrimSpace(ext))
	m := strings.ToLower(strings.TrimSpace(mime))
	switch {
	case imageExts[e] || strings.HasPrefix(m, "image/"):
		return "image"
	case videoExts[e] || strings.HasPrefix(m, "video/"):
		return "video"
	case audioExts[e] || strings.HasPrefix(m, "audio/"):
		return "audio"
	case documentExts[e] || strings.Contains(m, "pdf") || strings.Contains(m, "word") || strings.Contains(m, "excel") || strings.Contains(m, "powerpoint"):
		return "document"
	case archiveExts[e] || strings.Contains(m, "zip") || strings.Contains(m, "tar") || strings.Contains(m, "compressed"):
		return "archive"
	case codeExts[e] || strings.Contains(m, "json") || strings.Contains(m, "javascript") || strings.Contains(m, "xml"):
		return "code"
	default:
		return "other"
	}
}

// BuildObjectKey 生成带日期分区与随机 UUID 的规范化对象存储键
func BuildObjectKey(prefix, ext string) string {
	cleanPrefix := strings.Trim(strings.ReplaceAll(strings.TrimSpace(prefix), "\\", "/"), "/")
	now := time.Now()
	datePart := now.Format("2006/01/02")
	cleanExt := strings.ToLower(strings.TrimSpace(ext))
	if cleanExt != "" && !strings.HasPrefix(cleanExt, ".") {
		cleanExt = "." + cleanExt
	}
	fileName := randomHex(16) + cleanExt
	if cleanPrefix == "" {
		return datePart + "/" + fileName
	}
	return cleanPrefix + "/" + datePart + "/" + fileName
}

// DetectMimeType 优先结合扩展名与文件魔数识别准确的 Content-Type
func DetectMimeType(header []byte, ext, clientMime string) string {
	e := strings.ToLower(strings.TrimSpace(ext))
	switch e {
	case ".svg":
		return "image/svg+xml"
	case ".md":
		return "text/markdown; charset=utf-8"
	case ".json":
		return "application/json; charset=utf-8"
	case ".ts", ".tsx":
		return "text/typescript; charset=utf-8"
	case ".js", ".jsx":
		return "application/javascript; charset=utf-8"
	case ".css":
		return "text/css; charset=utf-8"
	case ".yaml", ".yml":
		return "application/yaml; charset=utf-8"
	case ".pdf":
		return "application/pdf"
	case ".mp4":
		return "video/mp4"
	case ".webm":
		return "video/webm"
	case ".mp3":
		return "audio/mpeg"
	case ".wav":
		return "audio/wav"
	}
	if len(header) > 0 {
		detected := http.DetectContentType(header)
		if detected != "" && detected != "application/octet-stream" {
			return detected
		}
	}
	if m := strings.TrimSpace(clientMime); m != "" {
		return m
	}
	return "application/octet-stream"
}

// ValidateUploadPolicy 校验存储渠道状态、文件大小上限与扩展名白名单
func ValidateUploadPolicy(cfg *entity.StorageConfig, fileName string, fileSize int64) (string, error) {
	if cfg == nil {
		return "", errors.New("未找到可用的存储配置")
	}
	if cfg.Status != 0 {
		return "", errors.New("目标存储渠道已被禁用")
	}
	cleanName := strings.TrimSpace(filepath.Base(fileName))
	if cleanName == "" || cleanName == "." || cleanName == ".." {
		return "", errors.New("文件名不合法")
	}
	ext := strings.ToLower(filepath.Ext(cleanName))

	if cfg.MaxFileSizeMB > 0 {
		maxBytes := cfg.MaxFileSizeMB * 1024 * 1024
		if fileSize > maxBytes {
			return "", fmt.Errorf("文件大小超出该存储渠道限制（最大 %d MB）", cfg.MaxFileSizeMB)
		}
	}

	if allowed := strings.TrimSpace(cfg.AllowedExts); allowed != "" {
		allowedMap := make(map[string]bool)
		for _, item := range strings.Split(allowed, ",") {
			norm := strings.ToLower(strings.TrimSpace(item))
			if norm == "" {
				continue
			}
			if !strings.HasPrefix(norm, ".") {
				norm = "." + norm
			}
			allowedMap[norm] = true
		}
		if len(allowedMap) > 0 && !allowedMap[ext] {
			return "", fmt.Errorf("当前存储渠道不允许上传 %q 类型文件", ext)
		}
	}
	return ext, nil
}

// BuildLocalRawURL 生成带 HMAC 过期签名的本地受控访问 URL，供前端预览、视频 Range 播放与下载使用
func BuildLocalRawURL(baseURL string, fileID uint, expireAt int64, download bool) string {
	dlVal := "0"
	if download {
		dlVal = "1"
	}
	payload := fmt.Sprintf("file=%d&exp=%d&dl=%s", fileID, expireAt, dlVal)
	sig := secret.SignHMAC(payload, "")
	path := fmt.Sprintf("/api/storage/raw/%d?exp=%d&dl=%s&sig=%s", fileID, expireAt, dlVal, sig)
	base := strings.TrimRight(strings.TrimSpace(baseURL), "/")
	if base == "" {
		return path
	}
	return base + path
}

// VerifyLocalRawSignature 校验本地受控访问签名与有效期
func VerifyLocalRawSignature(fileID uint, expStr, dlStr, sig string) (bool, bool) {
	exp, err := strconv.ParseInt(strings.TrimSpace(expStr), 10, 64)
	if err != nil || exp < time.Now().Unix() {
		return false, false
	}
	dlVal := "0"
	download := false
	if dlStr == "1" || strings.EqualFold(dlStr, "true") {
		dlVal = "1"
		download = true
	}
	payload := fmt.Sprintf("file=%d&exp=%d&dl=%s", fileID, exp, dlVal)
	return secret.VerifyHMAC(payload, sig, ""), download
}

// BuildThumbObjectKey 生成缩略图专用对象存储键，独立存于 _thumbs 分区下
func BuildThumbObjectKey(prefix, ext string) string {
	cleanPrefix := strings.Trim(strings.ReplaceAll(strings.TrimSpace(prefix), "\\", "/"), "/")
	if cleanPrefix == "" {
		return BuildObjectKey("_thumbs", ext)
	}
	return BuildObjectKey(cleanPrefix+"/_thumbs", ext)
}

// BuildLocalThumbURL 生成带 HMAC 过期签名的本地缩略图访问 URL
func BuildLocalThumbURL(baseURL string, fileID uint, expireAt int64) string {
	payload := fmt.Sprintf("thumb=%d&exp=%d", fileID, expireAt)
	sig := secret.SignHMAC(payload, "")
	path := fmt.Sprintf("/api/storage/thumb/%d?exp=%d&sig=%s", fileID, expireAt, sig)
	base := strings.TrimRight(strings.TrimSpace(baseURL), "/")
	if base == "" {
		return path
	}
	return base + path
}

// VerifyLocalThumbSignature 校验本地缩略图访问签名与有效期
func VerifyLocalThumbSignature(fileID uint, expStr, sig string) bool {
	exp, err := strconv.ParseInt(strings.TrimSpace(expStr), 10, 64)
	if err != nil || exp < time.Now().Unix() {
		return false
	}
	payload := fmt.Sprintf("thumb=%d&exp=%d", fileID, exp)
	return secret.VerifyHMAC(payload, sig, "")
}

// applyReadableFileScope 在数据权限基础上叠加文件可见性（public 全员可读；dept 同部门可读）
func applyReadableFileScope(scope *datascope.Scope) func(*gorm.DB) *gorm.DB {
	return func(db *gorm.DB) *gorm.DB {
		if scope == nil {
			return db.Where("1 = 0")
		}
		if scope.IsSuperAdmin || scope.AllData {
			return db
		}
		conds := []string{"visibility = 'public'"}
		args := make([]any, 0, 3)

		if scope.DeptID > 0 {
			conds = append(conds, "(visibility = 'dept' AND dept_id = ?)")
			args = append(args, scope.DeptID)
		}
		if len(scope.DeptIDs) > 0 {
			conds = append(conds, "dept_id IN ?")
			args = append(args, scope.DeptIDs)
		}
		if scope.IncludeSelf && scope.UserID > 0 {
			conds = append(conds, "created_by = ?")
			args = append(args, scope.UserID)
		}
		return db.Where("("+strings.Join(conds, " OR ")+")", args...)
	}
}

func canReadFile(scope *datascope.Scope, file *entity.StorageFile) bool {
	if scope == nil || file == nil {
		return false
	}
	if scope.IsSuperAdmin || scope.AllData {
		return true
	}
	if file.Visibility == "public" {
		return true
	}
	if file.Visibility == "dept" && scope.DeptID > 0 && file.DeptID == scope.DeptID {
		return true
	}
	return datascope.CanAccessRecord(scope, file.DeptID, file.CreatedBy)
}
