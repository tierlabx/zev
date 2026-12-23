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

		// React SPA History 路由回退
		serveIndex(c)
	})

	slog.Info("已启用内嵌前端静态托管（单二进制/一体模式）", "web_dist_dir", absDir)
	return true
}
