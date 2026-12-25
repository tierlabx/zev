package service

import (
	"net/url"
	"strings"
	"testing"
	"time"

	"zev-go/config"
	"zev-go/modules/storage/entity"
	"zev-go/pkg/datascope"
	"zev-go/pkg/secret"
)

func TestDetectCategoryAndBuildObjectKey(t *testing.T) {
	cases := []struct {
		ext  string
		mime string
		want string
	}{
		{".png", "image/png", "image"},
		{".mp4", "video/mp4", "video"},
		{".mp3", "audio/mpeg", "audio"},
		{".pdf", "application/pdf", "document"},
		{".zip", "application/zip", "archive"},
		{".ts", "text/typescript", "code"},
		{".bin", "application/octet-stream", "other"},
	}
	for _, tc := range cases {
		if got := DetectCategory(tc.ext, tc.mime); got != tc.want {
			t.Fatalf("DetectCategory(%q, %q) = %q, want %q", tc.ext, tc.mime, got, tc.want)
		}
	}

	key := BuildObjectKey("/zev/assets/", "PNG")
	if !strings.HasPrefix(key, "zev/assets/") || !strings.HasSuffix(key, ".png") {
		t.Fatalf("unexpected object key: %q", key)
	}
}

func TestValidateUploadPolicy(t *testing.T) {
	cfg := &entity.StorageConfig{
		Status:        0,
		MaxFileSizeMB: 10,
		AllowedExts:   ".png, jpg, .pdf",
	}
	ext, err := ValidateUploadPolicy(cfg, "report.PDF", 1024)
	if err != nil || ext != ".pdf" {
		t.Fatalf("expected valid .pdf, got ext=%q err=%v", ext, err)
	}
	if _, err := ValidateUploadPolicy(cfg, "script.sh", 100); err == nil {
		t.Fatal("expected error for disallowed extension")
	}
	if _, err := ValidateUploadPolicy(cfg, "big.png", 11*1024*1024); err == nil {
		t.Fatal("expected error for oversized file")
	}

	cfg.Status = 1
	if _, err := ValidateUploadPolicy(cfg, "ok.png", 100); err == nil {
		t.Fatal("expected error when config is disabled")
	}
}

func TestLocalRawURLSignatureAndVerify(t *testing.T) {
	exp := time.Now().Add(5 * time.Minute).Unix()
	raw := BuildLocalRawURL("https://cdn.example.com/", 42, exp, true)
	u, err := url.Parse(raw)
	if err != nil {
		t.Fatalf("parse url failed: %v", err)
	}
	q := u.Query()
	ok, dl := VerifyLocalRawSignature(42, q.Get("exp"), q.Get("dl"), q.Get("sig"))
	if !ok || !dl {
		t.Fatalf("expected valid download signature, ok=%v dl=%v", ok, dl)
	}
	if okWrong, _ := VerifyLocalRawSignature(43, q.Get("exp"), q.Get("dl"), q.Get("sig")); okWrong {
		t.Fatal("expected tampered file ID to fail signature verification")
	}

	expiredRaw := BuildLocalRawURL("", 42, time.Now().Add(-1*time.Minute).Unix(), false)
	eu, _ := url.Parse(expiredRaw)
	eq := eu.Query()
	if okExpired, _ := VerifyLocalRawSignature(42, eq.Get("exp"), eq.Get("dl"), eq.Get("sig")); okExpired {
		t.Fatal("expected expired signature to fail")
	}
}

func TestCanReadFileVisibility(t *testing.T) {
	scope := &datascope.Scope{UserID: 10, DeptID: 2, IncludeSelf: true}
	if !canReadFile(scope, &entity.StorageFile{Visibility: "public", CreatedBy: 99, DeptID: 8}) {
		t.Fatal("expected public file readable by any user")
	}
	if !canReadFile(scope, &entity.StorageFile{Visibility: "dept", CreatedBy: 99, DeptID: 2}) {
		t.Fatal("expected dept file readable by same dept user")
	}
	if canReadFile(scope, &entity.StorageFile{Visibility: "dept", CreatedBy: 99, DeptID: 3}) {
		t.Fatal("expected other dept file unreadable")
	}
	if !canReadFile(scope, &entity.StorageFile{Visibility: "private", CreatedBy: 10, DeptID: 9}) {
		t.Fatal("expected private file readable by creator")
	}
	if canReadFile(scope, &entity.StorageFile{Visibility: "private", CreatedBy: 99, DeptID: 2}) {
		t.Fatal("expected private file of another user unreadable")
	}
}

func TestChooseChunkSizeRespectsMaxParts(t *testing.T) {
	// 100GB 文件按默认 5MB 会超过 10000 片，必须自动抬高分片大小
	size := chooseChunkSize(100*1024*1024*1024, 0)
	if size <= defaultChunkSizeBytes {
		t.Fatalf("expected chunk size scaled up for 100GB file, got %d", size)
	}
	if (100*1024*1024*1024)/size > maxMultipartParts {
		t.Fatalf("parts exceed maxMultipartParts with chunkSize=%d", size)
	}
}

func TestBuildInitialConfigsByProvider(t *testing.T) {
	// 1. 默认 local 模式
	localRows, err := BuildInitialConfigs(config.Config{StorageProvider: "local", StorageLocalRoot: "/data/files"})
	if err != nil || len(localRows) != 1 || !localRows[0].IsDefault || localRows[0].Driver != "local" {
		t.Fatalf("unexpected local initial configs: %+v err=%v", localRows, err)
	}

	// 2. rustfs 模式：自动生成 local(非默认) + rustfs(默认)
	rustfsRows, err := BuildInitialConfigs(config.Config{
		StorageProvider:      "rustfs",
		RustFSEndpoint:       "http://rustfs:9000",
		RustFSPublicEndpoint: "http://localhost:9000",
		RustFSBucket:         "zev-files",
		RustFSAccessKey:      "rustfsadmin",
		RustFSSecretKey:      "rustfsadmin",
	})
	if err != nil || len(rustfsRows) != 2 {
		t.Fatalf("expected 2 configs for rustfs, got %d err=%v", len(rustfsRows), err)
	}
	if rustfsRows[0].IsDefault || !rustfsRows[1].IsDefault || !rustfsRows[1].UsePathStyle || rustfsRows[1].Preset != "rustfs" {
		t.Fatalf("unexpected rustfs config flags: %+v", rustfsRows[1])
	}

	// 3. 外部 s3 模式（含必填参数）
	s3Rows, err := BuildInitialConfigs(config.Config{
		StorageProvider: "s3",
		S3Preset:        "oss",
		S3Endpoint:      "https://oss-cn-hangzhou.aliyuncs.com",
		S3Bucket:        "prod-bucket",
		S3AccessKey:     "ak-test",
		S3SecretKey:     "sk-test",
	})
	if err != nil || len(s3Rows) != 2 || !s3Rows[1].IsDefault || s3Rows[1].Preset != "oss" {
		t.Fatalf("unexpected s3 initial configs: %+v err=%v", s3Rows, err)
	}
}

func TestToDriverConfigDecryptErrorMessageAndRecovery(t *testing.T) {
	// 1. 先用旧的默认开发密钥加密，再切换 APP_SECRET_KEY
	legacyAK, err := secret.Encrypt("rustfsadmin", secret.DevFallbackSecret)
	if err != nil {
		t.Fatalf("encrypt legacy ak failed: %v", err)
	}
	legacySK, err := secret.Encrypt("rustfsadmin", secret.DevFallbackSecret)
	if err != nil {
		t.Fatalf("encrypt legacy sk failed: %v", err)
	}
	t.Setenv("APP_SECRET_KEY", "rotated-app-secret-key-2026")
	t.Setenv("AGENT_SECRET_KEY", "")
	t.Setenv("JWT_SECRET", "rotated-jwt-secret-key-2026")

	svc := &ConfigService{}
	row := &entity.StorageConfig{
		Name:               "RustFS 对象存储",
		Driver:             "s3",
		Preset:             "rustfs",
		AccessKeyEncrypted: legacyAK,
		SecretKeyEncrypted: legacySK,
	}

	// toDriverConfig 应返回清晰的中文提示而非裸 cipher 错误
	if _, err := svc.toDriverConfig(row); err == nil || !strings.Contains(err.Error(), "凭据解密失败") || strings.Contains(err.Error(), "cipher:") {
		t.Fatalf("expected friendly Chinese decrypt error, got %v", err)
	}

	// recoverEncryptedCredential 应通过回退密钥找回明文并用新主密钥重加密
	updates, repaired, err := recoverEncryptedCredential(row, config.Config{})
	if err != nil || !repaired {
		t.Fatalf("expected credential recovery success, repaired=%v err=%v", repaired, err)
	}
	row.AccessKeyEncrypted = updates["access_key_encrypted"].(string)
	row.SecretKeyEncrypted = updates["secret_key_encrypted"].(string)
	drvCfg, err := svc.toDriverConfig(row)
	if err != nil || drvCfg.AccessKey != "rustfsadmin" || drvCfg.SecretKey != "rustfsadmin" {
		t.Fatalf("expected recovered config usable with new key, cfg=%+v err=%v", drvCfg, err)
	}

	// 2. 若密文完全损坏但匹配环境引导的 RustFS 渠道，应使用环境变量明文兜底重加密
	brokenRow := &entity.StorageConfig{
		Name:               "RustFS 对象存储",
		Driver:             "s3",
		Preset:             "rustfs",
		AccessKeyEncrypted: "invalid-base64!!!",
		SecretKeyEncrypted: "invalid-base64!!!",
	}
	updatesEnv, repairedEnv, err := recoverEncryptedCredential(brokenRow, config.Config{
		RustFSAccessKey: "env-ak",
		RustFSSecretKey: "env-sk",
	})
	if err != nil || !repairedEnv {
		t.Fatalf("expected env bootstrap recovery success, repaired=%v err=%v", repairedEnv, err)
	}
	brokenRow.AccessKeyEncrypted = updatesEnv["access_key_encrypted"].(string)
	brokenRow.SecretKeyEncrypted = updatesEnv["secret_key_encrypted"].(string)
	drvEnvCfg, err := svc.toDriverConfig(brokenRow)
	if err != nil || drvEnvCfg.AccessKey != "env-ak" || drvEnvCfg.SecretKey != "env-sk" {
		t.Fatalf("expected env recovered credentials, cfg=%+v err=%v", drvEnvCfg, err)
	}
}
