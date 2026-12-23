package service

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

const (
	// MaxAvatarUploadBytes 限制单张头像最大 5MB，防止恶意大文件占满磁盘
	MaxAvatarUploadBytes = 5 * 1024 * 1024
	defaultAvatarRoot    = "./storage_data/avatars"
)

// BuiltinAvatarPresets 与前端 @zev/bot-avatar 16 个内置预设 100% 一一对应
var BuiltinAvatarPresets = []string{
	"zev-avatar://preset/plush-squircle-plum",
	"zev-avatar://preset/plush-circle-mist",
	"zev-avatar://preset/plush-ghost-ink",
	"zev-avatar://preset/plush-cloud-sage",
	"zev-avatar://preset/plush-pebble-violet",
	"zev-avatar://preset/plush-diamond-sand",
	"zev-avatar://preset/plush-octopus-clay",
	"zev-avatar://preset/plush-scallop-sky",
	"zev-avatar://preset/flat-squircle-ink",
	"zev-avatar://preset/flat-hexagon-mist",
	"zev-avatar://preset/flat-ghost-plum",
	"zev-avatar://preset/flat-triangle-sage",
	"zev-avatar://preset/flat-drop-sand",
	"zev-avatar://preset/flat-pentagon-violet",
	"zev-avatar://preset/flat-pill-mint",
	"zev-avatar://preset/flat-cloud-berry",
}

var (
	builtinAvatarSet     = buildBuiltinAvatarSet()
	safeAvatarFilenameRe = regexp.MustCompile(`^[a-zA-Z0-9_-]+\.(png|jpg|webp|gif)$`)
	safeCustomAvatarRe   = regexp.MustCompile(`^zev-avatar://custom\?[a-zA-Z0-9&=._#-]+$`)
	allowedAvatarMimes   = map[string]string{
		"image/png":  ".png",
		"image/jpeg": ".jpg",
		"image/webp": ".webp",
		"image/gif":  ".gif",
	}
)

func buildBuiltinAvatarSet() map[string]struct{} {
	m := make(map[string]struct{}, len(BuiltinAvatarPresets))
	for _, uri := range BuiltinAvatarPresets {
		m[uri] = struct{}{}
	}
	return m
}

// RandomBuiltinAvatar 使用 crypto/rand 真随机返回一个内置头像 URI
func RandomBuiltinAvatar() string {
	n := int64(len(BuiltinAvatarPresets))
	if n == 0 {
		return ""
	}
	idx, err := rand.Int(rand.Reader, big.NewInt(n))
	if err != nil {
		return BuiltinAvatarPresets[0]
	}
	return BuiltinAvatarPresets[idx.Int64()]
}

// DefaultSeedAvatar 为种子用户返回确定性的精选内置头像
func DefaultSeedAvatar(index int) string {
	if len(BuiltinAvatarPresets) == 0 {
		return ""
	}
	if index < 0 {
		index = 0
	}
	return BuiltinAvatarPresets[index%len(BuiltinAvatarPresets)]
}

// IsValidAvatarValue 严格校验头像地址合法性，拦截 XSS 协议与控制字符
func IsValidAvatarValue(raw string) bool {
	avatar := strings.TrimSpace(raw)
	if avatar == "" {
		return true
	}
	if len(avatar) > 255 {
		return false
	}
	for _, r := range avatar {
		if r < 0x20 || r == 0x7f {
			return false
		}
	}
	if strings.HasPrefix(avatar, "http://") || strings.HasPrefix(avatar, "https://") || strings.HasPrefix(avatar, "/") {
		return true
	}
	if _, ok := builtinAvatarSet[avatar]; ok {
		return true
	}
	if safeCustomAvatarRe.MatchString(avatar) {
		return true
	}
	return false
}

// SetAvatarRoot 注入用户头像持久化存储目录
func (s *UserService) SetAvatarRoot(root string) {
	trimmed := strings.TrimSpace(root)
	if trimmed != "" {
		s.avatarRoot = trimmed
	}
}

func (s *UserService) getAvatarRoot() string {
	if strings.TrimSpace(s.avatarRoot) != "" {
		return s.avatarRoot
	}
	return defaultAvatarRoot
}

// UploadAvatar 校验魔数与大小后将头像原子写入磁盘，并返回永久站内访问路径
func (s *UserService) UploadAvatar(userID uint, size int64, r io.Reader) (string, error) {
	return s.saveUploadedAvatarToRoot(s.getAvatarRoot(), userID, size, r)
}

func (s *UserService) saveUploadedAvatarToRoot(root string, userID uint, size int64, r io.Reader) (string, error) {
	if size <= 0 {
		return "", errors.New("头像文件不能为空")
	}
	if size > MaxAvatarUploadBytes {
		return "", errors.New("头像文件大小不能超过 5MB")
	}

	if err := os.MkdirAll(root, 0o755); err != nil {
		return "", fmt.Errorf("创建头像目录失败: %w", err)
	}

	limited := io.LimitReader(r, MaxAvatarUploadBytes+1)
	header := make([]byte, 512)
	n, err := io.ReadFull(limited, header)
	if err != nil && !errors.Is(err, io.EOF) && !errors.Is(err, io.ErrUnexpectedEOF) {
		return "", fmt.Errorf("读取头像文件失败: %w", err)
	}
	header = header[:n]
	if len(header) == 0 {
		return "", errors.New("头像文件为空")
	}

	detectedMime := http.DetectContentType(header)
	ext, ok := allowedAvatarMimes[detectedMime]
	if !ok {
		return "", errors.New("仅支持 PNG、JPG、WebP 或 GIF 图片格式")
	}

	randBytes := make([]byte, 8)
	if _, err := rand.Read(randBytes); err != nil {
		return "", fmt.Errorf("生成文件名失败: %w", err)
	}
	filename := fmt.Sprintf("%d_%s%s", userID, hex.EncodeToString(randBytes), ext)

	tmpFile, err := os.CreateTemp(root, "avatar-tmp-*")
	if err != nil {
		return "", fmt.Errorf("创建临时文件失败: %w", err)
	}
	tmpPath := tmpFile.Name()
	cleanupTmp := true
	defer func() {
		_ = tmpFile.Close()
		if cleanupTmp {
			_ = os.Remove(tmpPath)
		}
	}()

	writtenHead, err := tmpFile.Write(header)
	if err != nil {
		return "", err
	}
	writtenRest, err := io.Copy(tmpFile, limited)
	if err != nil {
		return "", err
	}
	if int64(writtenHead)+writtenRest > MaxAvatarUploadBytes {
		return "", errors.New("头像文件大小不能超过 5MB")
	}
	if err := tmpFile.Close(); err != nil {
		return "", err
	}

	targetPath := filepath.Join(root, filename)
	if err := os.Rename(tmpPath, targetPath); err != nil {
		return "", fmt.Errorf("保存头像文件失败: %w", err)
	}
	cleanupTmp = false

	return "/api/system/avatar/" + filename, nil
}

// ResolveAvatarFilePath 严格校验文件名防路径穿越并返回绝对安全文件路径
func (s *UserService) ResolveAvatarFilePath(filename string) (string, error) {
	return resolveAvatarFilePathInRoot(s.getAvatarRoot(), filename)
}

func resolveAvatarFilePathInRoot(root, filename string) (string, error) {
	if !safeAvatarFilenameRe.MatchString(filename) {
		return "", errors.New("无效的头像文件名")
	}
	absRoot, err := filepath.Abs(root)
	if err != nil {
		return "", errors.New("头像目录解析失败")
	}
	absTarget, err := filepath.Abs(filepath.Join(absRoot, filename))
	if err != nil {
		return "", errors.New("头像路径解析失败")
	}
	rel, err := filepath.Rel(absRoot, absTarget)
	if err != nil || strings.HasPrefix(rel, "..") || filepath.IsAbs(rel) {
		return "", errors.New("非法文件路径")
	}
	info, err := os.Stat(absTarget)
	if err != nil || info.IsDir() {
		return "", errors.New("头像文件不存在")
	}
	return absTarget, nil
}
