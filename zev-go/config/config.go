package config

import (
	"log/slog"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	DBHost               string
	DBUser               string
	DBPassword           string
	DBName               string
	DBPort               string
	AppPort              string
	TrustedProxies       []string
	JWTSecret            string
	JWTExpireHours       int
	AppSecretKey         string
	AgentSecretKey       string
	StorageProvider      string
	StorageLocalRoot     string
	StoragePublicBaseURL string
	RustFSEndpoint       string
	RustFSPublicEndpoint string
	RustFSBucket         string
	RustFSAccessKey      string
	RustFSSecretKey      string
	S3Preset             string
	S3Endpoint           string
	S3PublicEndpoint     string
	S3CustomDomain       string
	S3Region             string
	S3Bucket             string
	S3UsePathStyle       bool
	S3AccessKey          string
	S3SecretKey          string
	LogLevel             string
	LogFormat            string
	LogFile              string
	LogMaxSizeMB         int
	LogMaxBackups        int
	LogSlowSQLMs         int
	// AdminURL 显式指定管理后台完整访问地址（独立部署或反向代理域名时配置，优先于 VitePort 动态拼接）
	AdminURL string
	// StorybookURL 显式指定 Storybook 完整访问地址（独立部署或反向代理域名时配置，优先于 StorybookPort 动态拼接）
	StorybookURL string
	// VitePort 开发模式前端 Vite 端口，未显式配置 AdminURL 时供 8080 门户页按当前 Host 动态拼接
	VitePort string
	// StorybookPort 开发模式 Storybook 端口，未显式配置 StorybookURL 时供 8080 门户页按当前 Host 动态拼接
	StorybookPort string
	// WebDistDir 可选前端静态构建产物目录（配置后由 Go 后端同端口直接托管 SPA，适合单二进制/一体部署）
	WebDistDir string
}

// LoadConfig 从环境变量中加载应用与数据库配置
func LoadConfig() Config {
	// 按优先级加载 .env（godotenv 不会覆盖已存在的环境变量：进程/Docker 环境变量 > zev-go/.env > 根目录 ../.env）；
	// 逐个加载可避免在 zev-go/.env 不存在时 godotenv.Load 多参提前返回而跳过根目录 ../.env。
	for _, envFile := range []string{".env", "../.env"} {
		_ = godotenv.Load(envFile)
	}

	dbHost := getEnv("DB_HOST", "localhost")
	dbUser := getEnv("DB_USER", "zev")
	dbPassword := getEnv("DB_PASSWORD", "password")
	dbName := getEnv("DB_NAME", "zev")
	dbPort := getEnv("DB_PORT", "5432")
	appPort := getEnv("APP_PORT", "8080")
	trustedProxiesStr := getEnv("TRUSTED_PROXIES", "127.0.0.1")
	jwtSecret := getEnv("JWT_SECRET", "zev-admin-secret-key-development")
	jwtExpireHours := getEnvInt("JWT_EXPIRE_HOURS", 24)
	appSecretKey := strings.TrimSpace(getEnv("APP_SECRET_KEY", ""))
	agentSecretKey := strings.TrimSpace(getEnv("AGENT_SECRET_KEY", ""))
	storageProvider := strings.ToLower(strings.TrimSpace(getEnv("STORAGE_PROVIDER", "local")))
	if storageProvider == "" {
		storageProvider = "local"
	}
	storageLocalRoot := strings.TrimSpace(getEnv("STORAGE_LOCAL_ROOT", "./storage_data"))
	if storageLocalRoot == "" {
		storageLocalRoot = "./storage_data"
	}
	storagePublicBaseURL := strings.TrimRight(strings.TrimSpace(getEnv("STORAGE_PUBLIC_BASE_URL", "")), "/")
	rustfsEndpoint := strings.TrimRight(strings.TrimSpace(getEnv("RUSTFS_ENDPOINT", "http://rustfs:9000")), "/")
	rustfsPublicEndpoint := strings.TrimRight(strings.TrimSpace(getEnv("RUSTFS_PUBLIC_ENDPOINT", "http://localhost:9000")), "/")
	rustfsBucket := strings.TrimSpace(getEnv("RUSTFS_BUCKET", "zev-files"))
	rustfsAccessKey := strings.TrimSpace(getEnv("RUSTFS_ACCESS_KEY", "rustfsadmin"))
	rustfsSecretKey := strings.TrimSpace(getEnv("RUSTFS_SECRET_KEY", "rustfsadmin"))
	s3Preset := strings.ToLower(strings.TrimSpace(getEnv("S3_PRESET", "custom")))
	s3Endpoint := strings.TrimRight(strings.TrimSpace(getEnv("S3_ENDPOINT", "")), "/")
	s3PublicEndpoint := strings.TrimRight(strings.TrimSpace(getEnv("S3_PUBLIC_ENDPOINT", "")), "/")
	s3CustomDomain := strings.TrimRight(strings.TrimSpace(getEnv("S3_CUSTOM_DOMAIN", "")), "/")
	s3Region := strings.TrimSpace(getEnv("S3_REGION", ""))
	s3Bucket := strings.TrimSpace(getEnv("S3_BUCKET", ""))
	s3UsePathStyle := getEnvBool("S3_USE_PATH_STYLE", false)
	s3AccessKey := strings.TrimSpace(getEnv("S3_ACCESS_KEY", ""))
	s3SecretKey := strings.TrimSpace(getEnv("S3_SECRET_KEY", ""))
	logLevel := getEnv("LOG_LEVEL", "info")
	logFormat := getEnv("LOG_FORMAT", "text")
	logFile := getEnv("LOG_FILE", "")
	logMaxSizeMB := getEnvInt("LOG_MAX_SIZE_MB", 20)
	logMaxBackups := getEnvInt("LOG_MAX_BACKUPS", 7)
	logSlowSQLMs := getEnvInt("LOG_SLOW_SQL_MS", 200)
	adminURL := strings.TrimSpace(getEnv("ADMIN_URL", ""))
	storybookURL := strings.TrimSpace(getEnv("STORYBOOK_URL", ""))
	vitePort := strings.TrimSpace(getEnv("VITE_PORT", "5173"))
	if vitePort == "" {
		vitePort = "5173"
	}
	storybookPort := strings.TrimSpace(getEnv("STORYBOOK_PORT", "6006"))
	if storybookPort == "" {
		storybookPort = "6006"
	}
	webDistDir := strings.TrimSpace(getEnv("WEB_DIST_DIR", ""))

	var trustedProxies []string
	if trustedProxiesStr != "" && trustedProxiesStr != "none" && trustedProxiesStr != "nil" {
		for _, proxy := range strings.Split(trustedProxiesStr, ",") {
			trustedProxies = append(trustedProxies, strings.TrimSpace(proxy))
		}
	}

	slog.Info("Loaded config for DB connection", "host", dbHost, "port", dbPort, "dbname", dbName)

	return Config{
		DBHost:               dbHost,
		DBUser:               dbUser,
		DBPassword:           dbPassword,
		DBName:               dbName,
		DBPort:               dbPort,
		AppPort:              appPort,
		TrustedProxies:       trustedProxies,
		JWTSecret:            jwtSecret,
		JWTExpireHours:       jwtExpireHours,
		AppSecretKey:         appSecretKey,
		AgentSecretKey:       agentSecretKey,
		StorageProvider:      storageProvider,
		StorageLocalRoot:     storageLocalRoot,
		StoragePublicBaseURL: storagePublicBaseURL,
		RustFSEndpoint:       rustfsEndpoint,
		RustFSPublicEndpoint: rustfsPublicEndpoint,
		RustFSBucket:         rustfsBucket,
		RustFSAccessKey:      rustfsAccessKey,
		RustFSSecretKey:      rustfsSecretKey,
		S3Preset:             s3Preset,
		S3Endpoint:           s3Endpoint,
		S3PublicEndpoint:     s3PublicEndpoint,
		S3CustomDomain:       s3CustomDomain,
		S3Region:             s3Region,
		S3Bucket:             s3Bucket,
		S3UsePathStyle:       s3UsePathStyle,
		S3AccessKey:          s3AccessKey,
		S3SecretKey:          s3SecretKey,
		LogLevel:             logLevel,
		LogFormat:            logFormat,
		LogFile:              logFile,
		LogMaxSizeMB:         logMaxSizeMB,
		LogMaxBackups:        logMaxBackups,
		LogSlowSQLMs:         logSlowSQLMs,
		AdminURL:             adminURL,
		StorybookURL:         storybookURL,
		VitePort:             vitePort,
		StorybookPort:        storybookPort,
		WebDistDir:           webDistDir,
	}
}

func getEnv(key, fallback string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	if value, exists := os.LookupEnv(key); exists {
		if n, err := strconv.Atoi(value); err == nil {
			return n
		}
	}
	return fallback
}

func getEnvBool(key string, fallback bool) bool {
	if value, exists := os.LookupEnv(key); exists {
		if b, err := strconv.ParseBool(strings.TrimSpace(value)); err == nil {
			return b
		}
	}
	return fallback
}
