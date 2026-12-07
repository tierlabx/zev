package portal

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestRegister_SwaggerEnabledAndDevLinks(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r, Options{
		Version:        "1.0",
		EnvMode:        "debug",
		SwaggerEnabled: true,
		ShowDevLinks:   true,
	})

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("期望状态码 200，实际为 %d", w.Code)
	}
	if ct := w.Header().Get("Content-Type"); !strings.Contains(ct, "text/html") {
		t.Fatalf("期望 Content-Type 包含 text/html，实际为 %q", ct)
	}

	body := w.Body.String()
	expectedSubstrings := []string{
		`href="/swagger/index.html"`,
		`href="/swagger/doc.json"`,
		`data-ping-url="/api/ping"`,
		`/portal/media/logo.svg`,
		`class="zev-logo-flow"`,
		`class="zev-flow-sheen"`,
		`class="zev-flow-under"`,
		`id="motion-btn"`,
		`data-motion="running"`,
		`zev_portal_theme`,
		`#111317`,
		`#F3F4F6`,
		`http://localhost:5173`,
		`data-dynamic-port="5173"`,
		`http://localhost:6006`,
		`data-dynamic-port="6006"`,
		`a[data-dynamic-port]`,
		`debug`,
	}
	for _, want := range expectedSubstrings {
		if !strings.Contains(body, want) {
			t.Errorf("响应 HTML 缺少预期内容 %q", want)
		}
	}

	forbiddenSubstrings := []string{
		`zev-hero.mp4`,
		`zev-hero.webp`,
		`sculpt-box`,
		`<video`,
		`<use `,
	}
	for _, item := range forbiddenSubstrings {
		if strings.Contains(body, item) {
			t.Errorf("响应 HTML 不应包含已废弃或禁止内容 %q", item)
		}
	}
}

func TestRegister_ProductionSwaggerDisabled(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r, Options{
		Version:        "1.0",
		EnvMode:        "release",
		SwaggerEnabled: false,
		ShowDevLinks:   false,
	})

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("期望状态码 200，实际为 %d", w.Code)
	}

	body := w.Body.String()
	if !strings.Contains(body, "ENABLE_SWAGGER=true") {
		t.Errorf("生产禁用态应提示如何通过 ENABLE_SWAGGER=true 开启 Swagger")
	}
	forbidden := []string{
		`href="/swagger/index.html"`,
		`http://localhost:5173`,
		`http://localhost:6006`,
		`data-dynamic-port="`,
		`>管理后台</a>`,
		`>Storybook</a>`,
	}
	for _, item := range forbidden {
		if strings.Contains(body, item) {
			t.Errorf("生产禁用态不应包含 %q", item)
		}
	}
}

func TestRegister_CustomPorts(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r, Options{
		Version:       "1.0",
		EnvMode:       "debug",
		ShowDevLinks:  true,
		AdminPort:     "5188",
		StorybookPort: "6009",
	})

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("期望状态码 200，实际为 %d", w.Code)
	}

	body := w.Body.String()
	for _, want := range []string{
		`href="http://localhost:5188"`,
		`data-dynamic-port="5188"`,
		`href="http://localhost:6009"`,
		`data-dynamic-port="6009"`,
	} {
		if !strings.Contains(body, want) {
			t.Errorf("自定义端口渲染缺少预期内容 %q", want)
		}
	}
	for _, forbid := range []string{
		`http://localhost:5173`,
		`http://localhost:6006`,
	} {
		if strings.Contains(body, forbid) {
			t.Errorf("自定义端口渲染不应回退默认地址 %q", forbid)
		}
	}
}

func TestRegister_ExplicitURLs(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r, Options{
		Version:       "1.0",
		EnvMode:       "debug",
		ShowDevLinks:  true,
		AdminURL:      "https://admin.zev.example.com",
		StorybookURL:  "https://storybook.zev.example.com",
		AdminPort:     "5188",
		StorybookPort: "6009",
	})

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("期望状态码 200，实际为 %d", w.Code)
	}

	body := w.Body.String()
	for _, want := range []string{
		`href="https://admin.zev.example.com"`,
		`>管理后台</a>`,
		`href="https://storybook.zev.example.com"`,
		`>Storybook</a>`,
	} {
		if !strings.Contains(body, want) {
			t.Errorf("显式 URL 渲染缺少预期内容 %q", want)
		}
	}
	for _, forbid := range []string{
		`data-dynamic-port="`,
		`http://localhost:5188`,
		`http://localhost:6009`,
	} {
		if strings.Contains(body, forbid) {
			t.Errorf("显式 URL 渲染不应包含动态端口属性或回退地址 %q", forbid)
		}
	}
}

func TestRegister_ProductionWithExplicitAdminURL(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r, Options{
		Version:        "1.0",
		EnvMode:        "release",
		SwaggerEnabled: false,
		ShowDevLinks:   false,
		AdminURL:       "https://admin.prod.example.com",
		StorybookURL:   "https://storybook.prod.example.com",
	})

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("期望状态码 200，实际为 %d", w.Code)
	}

	body := w.Body.String()
	for _, want := range []string{
		`href="https://admin.prod.example.com"`,
		`>管理后台</a>`,
	} {
		if !strings.Contains(body, want) {
			t.Errorf("生产模式显式配置 AdminURL 时应展示管理后台入口 %q", want)
		}
	}
	for _, forbid := range []string{
		`data-dynamic-port="`,
		`https://storybook.prod.example.com`,
		`>Storybook</a>`,
		`http://localhost:5173`,
		`http://localhost:6006`,
	} {
		if strings.Contains(body, forbid) {
			t.Errorf("生产模式不应包含开发态或动态端口内容 %q", forbid)
		}
	}
}

func TestRegister_MediaAssets(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r, Options{})

	req := httptest.NewRequest(http.MethodGet, "/portal/media/logo.svg", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("请求 /portal/media/logo.svg 期望状态码 200，实际为 %d", w.Code)
	}
	if w.Body.Len() == 0 {
		t.Fatalf("请求 /portal/media/logo.svg 返回空响应体")
	}
	if ct := strings.ToLower(w.Header().Get("Content-Type")); !strings.Contains(ct, "svg") {
		t.Errorf("请求 /portal/media/logo.svg 期望 Content-Type 包含 %q，实际为 %q", "svg", ct)
	}
	svgBody := w.Body.String()
	if !strings.Contains(svgBody, "<title>Zev · Flow Z</title>") || !strings.Contains(svgBody, "zev-flow-ink-static") {
		t.Errorf("logo.svg 内容未对齐流澜 · Flow Z 矢量标志")
	}

	// 验证已删除的旧版视频资源不再存在
	for _, legacyPath := range []string{"/portal/media/zev-hero.mp4", "/portal/media/zev-hero.webp"} {
		reqLegacy := httptest.NewRequest(http.MethodGet, legacyPath, nil)
		wLegacy := httptest.NewRecorder()
		r.ServeHTTP(wLegacy, reqLegacy)
		if wLegacy.Code != http.StatusNotFound {
			t.Errorf("已清理资源 %s 应返回 404，实际为 %d", legacyPath, wLegacy.Code)
		}
	}

	// 验证目录根路径禁止列出目录
	reqDir := httptest.NewRequest(http.MethodGet, "/portal/media/", nil)
	wDir := httptest.NewRecorder()
	r.ServeHTTP(wDir, reqDir)
	if wDir.Code != http.StatusNotFound {
		t.Fatalf("媒体目录路径应返回 404，实际为 %d", wDir.Code)
	}
}

func TestRegister_IndexRedirect(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r, Options{})

	req := httptest.NewRequest(http.MethodGet, "/index.html", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusFound {
		t.Fatalf("期望重定向状态码 302，实际为 %d", w.Code)
	}
	if loc := w.Header().Get("Location"); loc != "/" {
		t.Fatalf("期望重定向到 /，实际为 %q", loc)
	}
}

func TestRegister_FaviconNoContent(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r, Options{})

	req := httptest.NewRequest(http.MethodGet, "/favicon.ico", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusNoContent {
		t.Fatalf("期望状态码 204，实际为 %d", w.Code)
	}
}
