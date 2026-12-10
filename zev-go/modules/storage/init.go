package storage

import (
	"context"
	"log/slog"
	"os"

	"zev-go/config"
	"zev-go/modules"
	"zev-go/modules/storage/controller"
	"zev-go/modules/storage/entity"
	"zev-go/modules/storage/service"
	"zev-go/pkg/middleware"
	"zev-go/pkg/secret"
	pkgstorage "zev-go/pkg/storage"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// StorageModule 通用文件管理与多对象存储子系统模块
type StorageModule struct{}

func init() {
	modules.Register(&StorageModule{})
	modules.RegisterSeed("storage", "modules/storage/seed/seed.json")
}

func (m *StorageModule) Init(r *gin.Engine, db *gorm.DB) {
	if err := secret.ValidateProductionSecret(); err != nil {
		slog.Error("Storage模块安全配置校验失败", "err", err)
		os.Exit(1)
	}

	if err := db.AutoMigrate(entity.AllModels()...); err != nil {
		slog.Error("Storage模块迁移失败", "err", err)
		os.Exit(1)
	}

	cfg := config.LoadConfig()
	mgr := pkgstorage.NewManager()

	configSvc := service.NewConfigService(db, mgr)
	if err := configSvc.EnsureDefaultConfig(cfg); err != nil {
		slog.Error("初始化默认存储配置失败", "err", err)
		os.Exit(1)
	}

	folderSvc := service.NewFolderService(db)
	tagSvc := service.NewTagService(db)
	fileSvc := service.NewFileService(db, configSvc)
	uploadSvc := service.NewUploadService(db, configSvc, fileSvc)
	uploadSvc.StartCleanupLoop(context.Background())

	configCtrl := controller.NewConfigController(configSvc)
	folderCtrl := controller.NewFolderController(folderSvc)
	tagCtrl := controller.NewTagController(tagSvc)
	fileCtrl := controller.NewFileController(fileSvc, cfg.StoragePublicBaseURL)
	uploadCtrl := controller.NewUploadController(uploadSvc, cfg.StoragePublicBaseURL)

	// 本地受控原始文件流路由（依靠 HMAC 过期签名鉴权，支持 <img>/<video>/<iframe>/Range 请求直连）
	rawGroup := r.Group("/api/storage")
	rawGroup.Use(middleware.Cors())
	{
		rawGroup.GET("/raw/:id", fileCtrl.RawStream)
		rawGroup.GET("/thumb/:id", fileCtrl.ThumbStream)
	}

	// 受保护的存储管理与文件操作路由
	protected := r.Group("/api/storage")
	protected.Use(middleware.AuthMiddleware())
	protected.Use(middleware.DataScopeMiddleware(db))
	protected.Use(middleware.OperLogMiddleware(db))
	protected.Use(middleware.Cors())
	{
		cfgGroup := protected.Group("/config")
		{
			cfgGroup.GET("/list", middleware.RequirePermission(db, "storage:config:list"), configCtrl.List)
			cfgGroup.GET("/options", middleware.RequireAnyPermission(db, "storage:config:list", "storage:file:list", "storage:file:upload"), configCtrl.Options)
			cfgGroup.GET("/get/:id", middleware.RequirePermission(db, "storage:config:list"), configCtrl.Get)
			cfgGroup.POST("/create", middleware.RequirePermission(db, "storage:config:create"), configCtrl.Create)
			cfgGroup.PUT("/update", middleware.RequirePermission(db, "storage:config:update"), configCtrl.Update)
			cfgGroup.DELETE("/delete/:id", middleware.RequirePermission(db, "storage:config:delete"), configCtrl.Delete)
			cfgGroup.POST("/default/:id", middleware.RequirePermission(db, "storage:config:default"), configCtrl.SetDefault)
			cfgGroup.POST("/ping/:id", middleware.RequireAnyPermission(db, "storage:config:ping", "storage:config:list", "storage:config:update"), configCtrl.Ping)
			cfgGroup.POST("/cors/:id", middleware.RequireAnyPermission(db, "storage:config:ping", "storage:config:update"), configCtrl.ConfigureCORS)
		}

		folderGroup := protected.Group("/folder")
		{
			folderGroup.GET("/tree", middleware.RequireAnyPermission(db, "storage:file:list", "storage:folder:manage"), folderCtrl.Tree)
			folderGroup.POST("/create", middleware.RequirePermission(db, "storage:folder:manage"), folderCtrl.Create)
			folderGroup.PUT("/update", middleware.RequirePermission(db, "storage:folder:manage"), folderCtrl.Update)
			folderGroup.PUT("/move", middleware.RequirePermission(db, "storage:folder:manage"), folderCtrl.Move)
			folderGroup.DELETE("/delete/:id", middleware.RequirePermission(db, "storage:folder:manage"), folderCtrl.Delete)
		}

		tagGroup := protected.Group("/tag")
		{
			tagGroup.GET("/list", middleware.RequireAnyPermission(db, "storage:file:list", "storage:tag:manage"), tagCtrl.List)
			tagGroup.POST("/create", middleware.RequirePermission(db, "storage:tag:manage"), tagCtrl.Create)
			tagGroup.PUT("/update", middleware.RequirePermission(db, "storage:tag:manage"), tagCtrl.Update)
			tagGroup.DELETE("/delete/:id", middleware.RequirePermission(db, "storage:tag:manage"), tagCtrl.Delete)
			tagGroup.POST("/bind", middleware.RequireAnyPermission(db, "storage:tag:manage", "storage:file:update"), tagCtrl.BindFiles)
		}

		fileGroup := protected.Group("/file")
		{
			fileGroup.GET("/list", middleware.RequirePermission(db, "storage:file:list"), fileCtrl.List)
			fileGroup.GET("/get/:id", middleware.RequirePermission(db, "storage:file:list"), fileCtrl.Get)
			fileGroup.GET("/url/:id", middleware.RequireAnyPermission(db, "storage:file:list", "storage:file:download"), fileCtrl.AccessURL)
			fileGroup.POST("/check-hash", middleware.RequirePermission(db, "storage:file:upload"), fileCtrl.CheckHash)
			fileGroup.POST("/upload", middleware.RequirePermission(db, "storage:file:upload"), fileCtrl.Upload)
			fileGroup.POST("/thumbnail/:id", middleware.RequirePermission(db, "storage:file:upload"), fileCtrl.UploadThumbnail)
			fileGroup.PUT("/rename", middleware.RequirePermission(db, "storage:file:update"), fileCtrl.Rename)
			fileGroup.PUT("/move", middleware.RequirePermission(db, "storage:file:update"), fileCtrl.Move)
			fileGroup.PUT("/visibility", middleware.RequirePermission(db, "storage:file:update"), fileCtrl.Visibility)
			fileGroup.POST("/delete", middleware.RequirePermission(db, "storage:file:delete"), fileCtrl.Delete)
			fileGroup.POST("/restore", middleware.RequirePermission(db, "storage:file:delete"), fileCtrl.Restore)
			fileGroup.POST("/permanent", middleware.RequirePermission(db, "storage:file:delete"), fileCtrl.PermanentDelete)
			fileGroup.POST("/empty-trash", middleware.RequirePermission(db, "storage:file:delete"), fileCtrl.EmptyTrash)
		}

		uploadGroup := protected.Group("/upload")
		{
			uploadGroup.POST("/init", middleware.RequirePermission(db, "storage:file:upload"), uploadCtrl.Init)
			uploadGroup.POST("/part-urls", middleware.RequirePermission(db, "storage:file:upload"), uploadCtrl.PartURLs)
			uploadGroup.PUT("/part/:taskUuid/:partNumber", middleware.RequirePermission(db, "storage:file:upload"), uploadCtrl.UploadPart)
			uploadGroup.POST("/report-part", middleware.RequirePermission(db, "storage:file:upload"), uploadCtrl.ReportPart)
			uploadGroup.POST("/complete", middleware.RequirePermission(db, "storage:file:upload"), uploadCtrl.Complete)
			uploadGroup.POST("/abort", middleware.RequirePermission(db, "storage:file:upload"), uploadCtrl.Abort)
		}
	}
}
