package webstatic

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestRegisterWithScreenSubpath(t *testing.T) {
	gin.SetMode(gin.TestMode)
	dir := t.TempDir()

	writeFile := func(rel, content string) {
		t.Helper()
		full := filepath.Join(dir, filepath.FromSlash(rel))
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatalf("mkdir %s failed: %v", full, err)
		}
		if err := os.WriteFile(full, []byte(content), 0o644); err != nil {
			t.Fatalf("write %s failed: %v", full, err)
		}
	}

	writeFile("index.html", "<html>admin</html>")
	writeFile("assets/admin.js", "console.log('admin');")
	writeFile("screen/index.html", "<html>screen</html>")
	writeFile("screen/assets/app.js", "console.log('screen');")

	r := gin.New()
	if !Register(r, dir) {
		t.Fatal("expected Register to return true")
	}

	// 1. /screen 重定向至 /screen/
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/screen", nil)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusMovedPermanently || w.Header().Get("Location") != "/screen/" {
		t.Fatalf("expected 301 -> /screen/, got code=%d loc=%q", w.Code, w.Header().Get("Location"))
	}

	// 2. /screen/ 返回大屏 index.html 并禁缓存
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/screen/", nil)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), "screen") {
		t.Fatalf("expected screen index.html, got code=%d body=%q", w.Code, w.Body.String())
	}
	if !strings.Contains(w.Header().Get("Cache-Control"), "no-cache") {
		t.Fatalf("expected no-cache header on /screen/, got %q", w.Header().Get("Cache-Control"))
	}

	// 3. /screen/assets/app.js 强缓存
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/screen/assets/app.js", nil)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK || !strings.Contains(w.Header().Get("Cache-Control"), "immutable") {
		t.Fatalf("expected immutable asset response, got code=%d cc=%q", w.Code, w.Header().Get("Cache-Control"))
	}

	// 4. /api/missing 仍返回 JSON 404
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/api/missing", nil)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusNotFound || !strings.Contains(w.Body.String(), "not found") {
		t.Fatalf("expected JSON 404 on /api/missing, got code=%d body=%q", w.Code, w.Body.String())
	}
}
