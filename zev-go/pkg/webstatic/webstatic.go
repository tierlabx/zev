package webstatic

import (
	"log/slog"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"

	"github.com/gin-gonic/gin"
)

// Register 将编译后的前端 SPA 静态产物目录（如 zev-web/apps/admin/dist）挂载到 Gin 引擎。
// 用于单二进制一体部署或 All-in-One 单容器部署：
//   - /assets/* 强缓存 1 年（Vite 内容哈希产物）
//   - 若存在 <distDir>/screen/index.html，自动挂载 /screen/ 工业大屏子路径（含 /screen -> 301 /screen/ 与 /screen/assets/* 强缓存）
//   - / 与 SPA History 路由回退至 index.html（禁用缓存）
//   - /api/* 与 /swagger/* 保持 JSON 404，不回退到 HTML
func Register(r *gin.Engine, distDir string) bool {
	cleaned := strings.TrimSpace(distDir)
	if cleaned == "" {
		return false
	}

	absDir, err := filepath.Abs(cleaned)
	if err != nil {
		slog.Warn("WEB_DIST_DIR 路径解析失败，回退至默认门户页", "dir", cleaned, "err", err)
		return false
	}

	indexFile := filepath.Join(absDir, "index.html")
	info, err := os.Stat(indexFile)
	if err != nil || info.IsDir() {
		slog.Warn("WEB_DIST_DIR 未找到 index.html，回退至默认门户页", "dir", absDir)
		return false
	}

	serveIndex := func(c *gin.Context) {
		c.Header("Cache-Control", "no-cache, no-store, must-revalidate")
		c.File(indexFile)
	}

	assetsDir := filepath.Join(absDir, "assets")
	if stat, err := os.Stat(assetsDir); err == nil && stat.IsDir() {
		assetsFS := http.StripPrefix("/assets/", http.FileServer(http.Dir(assetsDir)))
		r.GET("/assets/*filepath", func(c *gin.Context) {
			c.Header("Cache-Control", "public, max-age=31536000, immutable")
			assetsFS.ServeHTTP(c.Writer, c.Request)
		})
	}

	// 可选挂载工业大屏子应用（<distDir>/screen/index.html）
	screenIndex := filepath.Join(absDir, "screen", "index.html")
	serveScreenIndex := func(c *gin.Context) {
		c.Header("Cache-Control", "no-cache, no-store, must-revalidate")
		c.File(screenIndex)
	}
	hasScreen := false
	if fi, err := os.Stat(screenIndex); err == nil && !fi.IsDir() {
		hasScreen = true
		// 显式注册带斜杠路由；无斜杠 /screen 在 NoRoute 中 301 跳转，避免 Gin RedirectTrailingSlash 形成重定向死循环
		r.GET("/screen/", serveScreenIndex)
		screenAssetsDir := filepath.Join(absDir, "screen", "assets")
		if stat, err := os.Stat(screenAssetsDir); err == nil && stat.IsDir() {
			screenAssetsFS := http.StripPrefix("/screen/assets/", http.FileServer(http.Dir(screenAssetsDir)))
			r.GET("/screen/assets/*filepath", func(c *gin.Context) {
				c.Header("Cache-Control", "public, max-age=31536000, immutable")
				screenAssetsFS.ServeHTTP(c.Writer, c.Request)
			})
		}
		slog.Info("已启用工业大屏同源静态托管", "path", "/screen/", "screen_index", screenIndex)
	}

	r.GET("/", serveIndex)

	r.NoRoute(func(c *gin.Context) {
		reqPath := c.Request.URL.Path
		if strings.HasPrefix(reqPath, "/api/") || reqPath == "/api" || strings.HasPrefix(reqPath, "/swagger/") {
			c.JSON(http.StatusNotFound, gin.H{"code": 404, "msg": "not found"})
			return
		}
		if c.Request.Method != http.MethodGet && c.Request.Method != http.MethodHead {
			c.Status(http.StatusNotFound)
			return
		}

		// 安全拼接静态文件路径，防止路径穿越
		cleanURLPath := path.Clean("/" + reqPath)
		relPath := strings.TrimPrefix(cleanURLPath, "/")
		if relPath != "" && relPath != "." {
			candidate := filepath.Join(absDir, filepath.FromSlash(relPath))
			relCheck, relErr := filepath.Rel(absDir, candidate)
			if relErr == nil && !strings.HasPrefix(relCheck, "..") {
				if fi, statErr := os.Stat(candidate); statErr == nil && !fi.IsDir() {
					if strings.EqualFold(filepath.Base(candidate), "index.html") {
						c.Header("Cache-Control", "no-cache, no-store, must-revalidate")
					}
					c.File(candidate)
					return
				}
			}
		}

		// 无斜杠 /screen 统一 301 至 /screen/，保证相对静态路径 ./assets/ 解析正确
		if hasScreen && reqPath == "/screen" {
			c.Redirect(http.StatusMovedPermanently, "/screen/")
			return
		}

		// 大屏子路径未命中具体静态文件时，回退至 screen/index.html 而不是主站 index.html
		if hasScreen && (reqPath == "/screen/" || strings.HasPrefix(reqPath, "/screen/")) {
			serveScreenIndex(c)
			return
		}

		// React SPA History 路由回退
		serveIndex(c)
	})

	slog.Info("已启用内嵌前端静态托管（单二进制/一体模式）", "web_dist_dir", absDir)
	return true
}
