package storage

import (
	"bytes"
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLocalDriver_PutGetDeleteAndTraversalGuard(t *testing.T) {
	root := t.TempDir()
	drv, err := NewLocalDriver(root)
	if err != nil {
		t.Fatalf("NewLocalDriver failed: %v", err)
	}
	ctx := context.Background()

	if err := drv.Ping(ctx); err != nil {
		t.Fatalf("Ping failed: %v", err)
	}

	// 阻断路径穿越攻击
	for _, badKey := range []string{"../etc/passwd", "a/../../b", "", ".multipart/x", "/./secret"} {
		if _, err := drv.Put(ctx, badKey, strings.NewReader("bad"), 3, PutOptions{}); !errors.Is(err, ErrInvalidKey) {
			t.Fatalf("expected ErrInvalidKey for %q, got %v", badKey, err)
		}
	}

	content := []byte("hello zev storage")
	info, err := drv.Put(ctx, "2026/12/08/hello.txt", bytes.NewReader(content), int64(len(content)), PutOptions{ContentType: "text/plain"})
	if err != nil {
		t.Fatalf("Put failed: %v", err)
	}
	if info.Size != int64(len(content)) || info.ETag == "" {
		t.Fatalf("unexpected ObjectInfo: %+v", info)
	}

	rc, stat, err := drv.Get(ctx, "2026/12/08/hello.txt")
	if err != nil {
		t.Fatalf("Get failed: %v", err)
	}
	got, _ := io.ReadAll(rc)
	_ = rc.Close()
	if string(got) != string(content) || stat.Size != int64(len(content)) {
		t.Fatalf("content mismatch: got %q", string(got))
	}

	if err := drv.Delete(ctx, "2026/12/08/hello.txt"); err != nil {
		t.Fatalf("Delete failed: %v", err)
	}
	if _, err := drv.Stat(ctx, "2026/12/08/hello.txt"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("expected ErrNotFound after delete, got %v", err)
	}
	// 空父目录应被自动清理
	if _, err := os.Stat(filepath.Join(root, "2026")); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("expected empty parent directory cleaned up, got err=%v", err)
	}
}

func TestLocalDriver_MultipartCompleteAndAbort(t *testing.T) {
	root := t.TempDir()
	drv, err := NewLocalDriver(root)
	if err != nil {
		t.Fatalf("NewLocalDriver failed: %v", err)
	}
	ctx := context.Background()

	uploadID, err := drv.InitMultipart(ctx, "big/archive.bin", "application/octet-stream")
	if err != nil {
		t.Fatalf("InitMultipart failed: %v", err)
	}

	// 故意乱序上传分片 2 和 1，验证按 PartNumber 升序合并
	etag2, err := drv.UploadPart(ctx, "big/archive.bin", uploadID, 2, strings.NewReader("WORLD"), 5)
	if err != nil {
		t.Fatalf("UploadPart 2 failed: %v", err)
	}
	etag1, err := drv.UploadPart(ctx, "big/archive.bin", uploadID, 1, strings.NewReader("HELLO-"), 6)
	if err != nil {
		t.Fatalf("UploadPart 1 failed: %v", err)
	}

	info, err := drv.CompleteMultipart(ctx, "big/archive.bin", uploadID, []CompletedPart{
		{PartNumber: 2, ETag: etag2},
		{PartNumber: 1, ETag: etag1},
	})
	if err != nil {
		t.Fatalf("CompleteMultipart failed: %v", err)
	}
	if info.Size != 11 {
		t.Fatalf("expected merged size 11, got %d", info.Size)
	}

	rc, _, err := drv.Get(ctx, "big/archive.bin")
	if err != nil {
		t.Fatalf("Get merged failed: %v", err)
	}
	merged, _ := io.ReadAll(rc)
	_ = rc.Close()
	if string(merged) != "HELLO-WORLD" {
		t.Fatalf("unexpected merged body: %q", string(merged))
	}

	// 测试 Abort 清理
	abortID, err := drv.InitMultipart(ctx, "big/abort.bin", "")
	if err != nil {
		t.Fatalf("InitMultipart abort failed: %v", err)
	}
	if err := drv.AbortMultipart(ctx, "big/abort.bin", abortID); err != nil {
		t.Fatalf("AbortMultipart failed: %v", err)
	}
	if _, err := os.Stat(filepath.Join(root, multipartTempDir, abortID)); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("expected multipart dir removed after abort, err=%v", err)
	}
}
