package config

import (
	"log/slog"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	DBHost         string
	DBUser         string
	DBPassword     string
	DBName         string
	DBPort         string
	AppPort        string
	TrustedProxies []string
	JWTSecret      string
	JWTExpireHours int
	AgentSecretKey string
	LogLevel       string
	LogFormat      string
	LogFile        string
	LogMaxSizeMB   int
	LogMaxBackups  int
	LogSlowSQLMs   int
	// AdminURL 显式指定管理后台完整访问地址（独立部署或反向代理域名时配置，优先于 VitePort 动态拼接）
	AdminURL string
	// StorybookURL 显式指定 Storybook 完整访问地址（独立部署或反向代理域名时配置，优先于 StorybookPort 动态拼接）
	StorybookURL string
	// VitePort 开发模式前端 Vite 端口，未显式配置 AdminURL 时供 8080 门户页按当前 Host 动态拼接
	VitePort string
	// StorybookPort 开发模式 Storybook 端口，未显式配置 StorybookURL 时供 8080 门户页按当前 Host 动态拼接
	StorybookPort string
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
	agentSecretKey := strings.TrimSpace(getEnv("AGENT_SECRET_KEY", ""))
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

	var trustedProxies []string
	if trustedProxiesStr != "" && trustedProxiesStr != "none" && trustedProxiesStr != "nil" {
		for _, proxy := range strings.Split(trustedProxiesStr, ",") {
			trustedProxies = append(trustedProxies, strings.TrimSpace(proxy))
		}
	}

	slog.Info("Loaded config for DB connection", "host", dbHost, "port", dbPort, "dbname", dbName)

	return Config{
		DBHost:         dbHost,
		DBUser:         dbUser,
		DBPassword:     dbPassword,
		DBName:         dbName,
		DBPort:         dbPort,
		AppPort:        appPort,
		TrustedProxies: trustedProxies,
		JWTSecret:      jwtSecret,
		JWTExpireHours: jwtExpireHours,
		AgentSecretKey: agentSecretKey,
		LogLevel:       logLevel,
		LogFormat:      logFormat,
		LogFile:        logFile,
		LogMaxSizeMB:   logMaxSizeMB,
		LogMaxBackups:  logMaxBackups,
		LogSlowSQLMs:   logSlowSQLMs,
		AdminURL:       adminURL,
		StorybookURL:   storybookURL,
		VitePort:       vitePort,
		StorybookPort:  storybookPort,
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
