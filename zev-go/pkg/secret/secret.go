package secret

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"io"
	"log/slog"
	"os"
	"strings"
	"sync"
)

const (
	// DevFallbackSecret 开发环境默认加密种子（生产模式禁止回退使用）
	DevFallbackSecret = "zev-agent-dev-secret-key"
	// DefaultJWTDevSecret 默认开发态 JWT 密钥，用于校验生产环境是否已完成安全替换
	DefaultJWTDevSecret = "zev-admin-secret-key-development"
)

var devKeyWarnOnce sync.Once

// ValidateProductionSecret 在 release 生产模式下校验是否显式配置了安全的加密密钥，禁止回退到开发默认串
func ValidateProductionSecret() error {
	if !strings.EqualFold(strings.TrimSpace(os.Getenv("GIN_MODE")), "release") {
		return nil
	}
	if strings.TrimSpace(os.Getenv("APP_SECRET_KEY")) != "" {
		return nil
	}
	if strings.TrimSpace(os.Getenv("AGENT_SECRET_KEY")) != "" {
		return nil
	}
	jwtSecret := strings.TrimSpace(os.Getenv("JWT_SECRET"))
	if jwtSecret != "" && jwtSecret != DefaultJWTDevSecret {
		return nil
	}
	return errors.New("生产模式 (GIN_MODE=release) 必须显式配置 APP_SECRET_KEY / AGENT_SECRET_KEY（或非默认 JWT_SECRET）以保护敏感凭据")
}

// deriveKey 将显式传入密钥或环境变量密钥派生为固定 32 字节 AES-256 密钥
func deriveKey(secret string) []byte {
	s := strings.TrimSpace(secret)
	if s == "" {
		s = strings.TrimSpace(os.Getenv("APP_SECRET_KEY"))
	}
	if s == "" {
		s = strings.TrimSpace(os.Getenv("AGENT_SECRET_KEY"))
	}
	if s == "" {
		s = strings.TrimSpace(os.Getenv("JWT_SECRET"))
	}
	if s == "" {
		devKeyWarnOnce.Do(func() {
			slog.Warn("APP_SECRET_KEY / AGENT_SECRET_KEY / JWT_SECRET 均未配置，当前回退使用开发环境内置密钥，请勿用于生产环境")
		})
		s = DevFallbackSecret
	}
	sum := sha256.Sum256([]byte(s))
	return sum[:]
}

// Encrypt 使用 AES-256-GCM 加密敏感凭据并返回 Base64 密文
func Encrypt(plaintext, secret string) (string, error) {
	if plaintext == "" {
		return "", nil
	}
	block, err := aes.NewCipher(deriveKey(secret))
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}
	sealed := gcm.Seal(nonce, nonce, []byte(plaintext), nil)
	return base64.StdEncoding.EncodeToString(sealed), nil
}

// resolvePrimarySecret 按优先级解析当前主加密种子，与 deriveKey("") 保持一致
func resolvePrimarySecret() string {
	if s := strings.TrimSpace(os.Getenv("APP_SECRET_KEY")); s != "" {
		return s
	}
	if s := strings.TrimSpace(os.Getenv("AGENT_SECRET_KEY")); s != "" {
		return s
	}
	if s := strings.TrimSpace(os.Getenv("JWT_SECRET")); s != "" {
		return s
	}
	return DevFallbackSecret
}

// Decrypt 解密 AES-256-GCM 加密的凭据
func Decrypt(ciphertext, secret string) (string, error) {
	if ciphertext == "" {
		return "", nil
	}
	raw, err := base64.StdEncoding.DecodeString(ciphertext)
	if err != nil {
		return "", err
	}
	block, err := aes.NewCipher(deriveKey(secret))
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	if len(raw) < gcm.NonceSize() {
		return "", errors.New("密文长度不合法")
	}
	nonce, body := raw[:gcm.NonceSize()], raw[gcm.NonceSize():]
	plain, err := gcm.Open(nil, nonce, body, nil)
	if err != nil {
		return "", err
	}
	return string(plain), nil
}

// DecryptWithFallback 优先使用当前主密钥解密；失败时按优先级尝试历史默认/回退密钥，用于密钥迁移自愈
func DecryptWithFallback(ciphertext string) (plaintext string, usedFallback bool, err error) {
	if ciphertext == "" {
		return "", false, nil
	}
	plain, primaryErr := Decrypt(ciphertext, "")
	if primaryErr == nil {
		return plain, false, nil
	}

	primary := resolvePrimarySecret()
	rawCandidates := []string{
		os.Getenv("AGENT_SECRET_KEY"),
		os.Getenv("JWT_SECRET"),
		DefaultJWTDevSecret,
		DevFallbackSecret,
	}
	seen := map[string]struct{}{primary: {}}
	for _, raw := range rawCandidates {
		candidate := strings.TrimSpace(raw)
		if candidate == "" {
			continue
		}
		if _, exists := seen[candidate]; exists {
			continue
		}
		seen[candidate] = struct{}{}
		if dec, decErr := Decrypt(ciphertext, candidate); decErr == nil {
			return dec, true, nil
		}
	}
	return "", false, primaryErr
}

// MaskSecret 对敏感密钥做安全脱敏展示，仅保留少量首尾字符便于核对
func MaskSecret(secret string) string {
	s := strings.TrimSpace(secret)
	if s == "" {
		return ""
	}
	runes := []rune(s)
	if len(runes) <= 8 {
		return "****"
	}
	return string(runes[:4]) + "****" + string(runes[len(runes)-4:])
}

// SignHMAC 使用 HMAC-SHA256 为受控临时链接载荷生成十六进制签名
func SignHMAC(payload, secret string) string {
	mac := hmac.New(sha256.New, deriveKey(secret))
	_, _ = mac.Write([]byte(payload))
	return hex.EncodeToString(mac.Sum(nil))
}

// VerifyHMAC 恒定时间校验临时链接签名是否合法
func VerifyHMAC(payload, signature, secret string) bool {
	if signature == "" {
		return false
	}
	expected := SignHMAC(payload, secret)
	return hmac.Equal([]byte(strings.ToLower(signature)), []byte(expected))
}
