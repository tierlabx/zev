package storage

import (
	"context"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestS3Driver_DualEndpointPresign(t *testing.T) {
	drv, err := NewS3Driver(Config{
		Driver:         DriverS3,
		Preset:         PresetRustFS,
		Endpoint:       "http://rustfs:9000",
		PublicEndpoint: "http://localhost:9000",
		Region:         "us-east-1",
		Bucket:         "zev-files",
		UsePathStyle:   true,
		AccessKey:      "rustfsadmin",
		SecretKey:      "rustfsadmin",
	})
	if err != nil {
		t.Fatalf("NewS3Driver failed: %v", err)
	}

	ctx := context.Background()
	getURL, err := drv.PresignGet(ctx, "2026/12/08/demo.png", PresignOptions{Expire: 10 * time.Minute})
	if err != nil {
		t.Fatalf("PresignGet failed: %v", err)
	}
	u, err := url.Parse(getURL)
	if err != nil {
		t.Fatalf("parse presign URL failed: %v", err)
	}
	if u.Host != "localhost:9000" {
		t.Fatalf("expected presign host localhost:9000, got %q (url=%s)", u.Host, getURL)
	}
	if !strings.HasPrefix(u.Path, "/zev-files/2026/12/08/demo.png") {
		t.Fatalf("expected path-style bucket path, got %q", u.Path)
	}

	partURL, err := drv.PresignUploadPart(ctx, "big/video.mp4", "upload-123", 3, 15*time.Minute)
	if err != nil {
		t.Fatalf("PresignUploadPart failed: %v", err)
	}
	pu, err := url.Parse(partURL)
	if err != nil {
		t.Fatalf("parse part URL failed: %v", err)
	}
	if pu.Host != "localhost:9000" || !strings.Contains(pu.RawQuery, "partNumber=3") {
		t.Fatalf("unexpected part presign url: %s", partURL)
	}
}
