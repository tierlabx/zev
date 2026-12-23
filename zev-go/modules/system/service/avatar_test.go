package service

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"zev-go/modules/system/dto"
	"zev-go/pkg/captcha"
)

func TestRandomBuiltinAvatar(t *testing.T) {
	seen := make(map[string]struct{})
	for i := 0; i < 64; i++ {
		uri := RandomBuiltinAvatar()
		if !strings.HasPrefix(uri, "zev-avatar://preset/") {
			t.Fatalf("意外的随机头像 URI: %q", uri)
		}
		if !IsValidAvatarValue(uri) {
			t.Fatalf("随机生成的头像 URI 未通过合法性校验: %q", uri)
		}
		seen[uri] = struct{}{}
	}
	if len(seen) < 2 {
		t.Fatalf("随机头像分布异常，仅命中 %d 种", len(seen))
	}
}

func TestIsValidAvatarValue(t *testing.T) {
	valid := []string{
		"",
		"https://example.com/a.png",
		"http://example.com/a.png",
		"/api/system/avatar/1_abcd.webp",
		"zev-avatar://preset/plush-squircle-plum",
		"zev-avatar://custom?shape=squircle&material=plush&color=8B5CF6&expr=curious&state=idle",
	}
	for _, v := range valid {
		if !IsValidAvatarValue(v) {
			t.Fatalf("期望合法却被拦截: %q", v)
		}
	}

	invalid := []string{
		"javascript:alert(1)",
		"data:image/svg+xml,<svg onload=alert(1)>",
		"zev-avatar://preset/not-exists",
		"zev-avatar://custom?shape=<script>",
		"https://example.com/a.png\r\nX-Inject: 1",
		strings.Repeat("a", 256),
	}
	for _, v := range invalid {
		if IsValidAvatarValue(v) {
			t.Fatalf("期望拦截却误放行: %q", v)
		}
	}
}

func TestSaveAndResolveUploadedAvatar(t *testing.T) {
	tmpDir := t.TempDir()
	svc := NewUserService(nil, nil, nil, nil, captcha.NewDefault())
	svc.SetAvatarRoot(tmpDir)

	// 1x1 合法 PNG 魔数头
	pngData := []byte{
		0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
		0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
		0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
		0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
		0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41,
		0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
		0x00, 0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d,
		0xb0, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
		0x44, 0xae, 0x42, 0x60, 0x82,
	}

	urlPath, err := svc.UploadAvatar(42, int64(len(pngData)), bytes.NewReader(pngData))
	if err != nil {
		t.Fatalf("合法 PNG 上传失败: %v", err)
	}
	if !strings.HasPrefix(urlPath, "/api/system/avatar/42_") || !strings.HasSuffix(urlPath, ".png") {
		t.Fatalf("返回 URL 不符合预期: %q", urlPath)
	}

	filename := strings.TrimPrefix(urlPath, "/api/system/avatar/")
	resolved, err := svc.ResolveAvatarFilePath(filename)
	if err != nil {
		t.Fatalf("解析已上传文件失败: %v", err)
	}
	if _, err := os.Stat(resolved); err != nil {
		t.Fatalf("目标文件不存在: %v", err)
	}

	// 非图片魔数应被拦截
	if _, err := svc.UploadAvatar(42, 16, bytes.NewReader([]byte("<script>alert()</script>"))); err == nil {
		t.Fatal("非法格式内容应当被魔数校验拒绝")
	}

	// 路径穿越应被拦截
	for _, bad := range []string{"../secret.png", "..\\secret.png", "foo/bar.png", "x.exe"} {
		if _, err := svc.ResolveAvatarFilePath(bad); err == nil {
			t.Fatalf("路径穿越参数应当被拒绝: %q", bad)
		}
	}
	_ = filepath.Clean(tmpDir)
}

func TestUserServiceRegisterRejectsInvalidCaptcha(t *testing.T) {
	svc := NewUserService(nil, nil, nil, nil, captcha.NewDefault())

	_, err := svc.Register(dto.RegisterReq{
		Username:    "newuser01",
		Password:    "password123",
		CaptchaID:   "bad-id",
		CaptchaCode: "0000",
	}, dto.ClientMeta{IP: "127.0.0.1"})

	if err == nil || err.Error() != "验证码错误或已过期" {
		t.Fatalf("期望验证码错误提示，实际: %v", err)
	}
}
