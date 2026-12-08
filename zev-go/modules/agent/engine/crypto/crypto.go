package crypto

import "zev-go/pkg/secret"

const defaultJWTDevSecret = secret.DefaultJWTDevSecret

// ValidateProductionSecret 在 release 生产模式下校验是否显式配置了安全的加密密钥
func ValidateProductionSecret() error {
	return secret.ValidateProductionSecret()
}

// Encrypt 使用 AES-256-GCM 加密敏感凭据并返回 Base64 密文
func Encrypt(plaintext, key string) (string, error) {
	return secret.Encrypt(plaintext, key)
}

// Decrypt 解密 AES-256-GCM 加密的凭据
func Decrypt(ciphertext, key string) (string, error) {
	return secret.Decrypt(ciphertext, key)
}

// MaskSecret 对 API Key 做安全脱敏展示，仅保留少量首尾字符便于管理员核对
func MaskSecret(val string) string {
	return secret.MaskSecret(val)
}
