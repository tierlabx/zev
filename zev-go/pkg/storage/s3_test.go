package storage

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
)

func TestS3DriverAutoCreatesBucketOnce(t *testing.T) {
	var bucketExists atomic.Bool
	var headCount atomic.Int32
	var createCount atomic.Int32
	var putCount atomic.Int32

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodHead && r.URL.Path == "/zev-files":
			headCount.Add(1)
			if !bucketExists.Load() {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			w.WriteHeader(http.StatusOK)
		case r.Method == http.MethodPut && r.URL.Path == "/zev-files":
			createCount.Add(1)
			bucketExists.Store(true)
			w.WriteHeader(http.StatusOK)
		case r.Method == http.MethodPut && strings.HasPrefix(r.URL.Path, "/zev-files/"):
			if !bucketExists.Load() {
				w.WriteHeader(http.StatusNotFound)
				_, _ = w.Write([]byte(`<Error><Code>NoSuchBucket</Code><Message>The specified bucket does not exist</Message></Error>`))
				return
			}
			putCount.Add(1)
			w.Header().Set("ETag", `"etag-test"`)
			w.WriteHeader(http.StatusOK)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	drv, err := NewS3Driver(Config{
		Driver:       DriverS3,
		Preset:       PresetRustFS,
		Endpoint:     srv.URL,
		Region:       "us-east-1",
		Bucket:       "zev-files",
		UsePathStyle: true,
		AccessKey:    "rustfsadmin",
		SecretKey:    "rustfsadmin",
	})
	if err != nil {
		t.Fatalf("NewS3Driver failed: %v", err)
	}

	ctx := context.Background()
	// 首次 Put 应自动触发 HeadBucket -> CreateBucket -> PutObject
	if _, err := drv.Put(ctx, "docs/hello.txt", bytes.NewReader([]byte("hello")), 5, PutOptions{ContentType: "text/plain"}); err != nil {
		t.Fatalf("first Put failed: %v", err)
	}
	if headCount.Load() != 1 || createCount.Load() != 1 || putCount.Load() != 1 {
		t.Fatalf("unexpected counts after first Put: head=%d create=%d put=%d", headCount.Load(), createCount.Load(), putCount.Load())
	}

	// 二次 Put 应命中 bucketReady 缓存，不再重复发起 HeadBucket / CreateBucket
	if _, err := drv.Put(ctx, "docs/world.txt", bytes.NewReader([]byte("world")), 5, PutOptions{ContentType: "text/plain"}); err != nil {
		t.Fatalf("second Put failed: %v", err)
	}
	if headCount.Load() != 1 || createCount.Load() != 1 || putCount.Load() != 2 {
		t.Fatalf("unexpected counts after second Put: head=%d create=%d put=%d", headCount.Load(), createCount.Load(), putCount.Load())
	}
}
