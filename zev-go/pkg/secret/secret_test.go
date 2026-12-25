package secret

import "testing"

func TestEncryptDecryptAndMask(t *testing.T) {
	plain := "sk-proj-1234567890abcdef"
	enc, err := Encrypt(plain, "unit-test-secret")
	if err != nil {
		t.Fatalf("Encrypt failed: %v", err)
	}
	if enc == plain || enc == "" {
		t.Fatalf("expected encrypted ciphertext, got %q", enc)
	}
	dec, err := Decrypt(enc, "unit-test-secret")
	if err != nil || dec != plain {
		t.Fatalf("Decrypt mismatch: got %q err=%v", dec, err)
	}
	if _, err := Decrypt(enc, "wrong-secret"); err == nil {
		t.Fatal("expected error with wrong secret")
	}
	if got := MaskSecret(plain); got != "sk-p****cdef" {
		t.Fatalf("unexpected mask: %q", got)
	}
	if got := MaskSecret("short"); got != "****" {
		t.Fatalf("unexpected short mask: %q", got)
	}
}

func TestValidateProductionSecret(t *testing.T) {
	t.Setenv("GIN_MODE", "release")
	t.Setenv("APP_SECRET_KEY", "")
	t.Setenv("AGENT_SECRET_KEY", "")
	t.Setenv("JWT_SECRET", DefaultJWTDevSecret)
	if err := ValidateProductionSecret(); err == nil {
		t.Fatal("expected error in release mode without explicit secret")
	}

	t.Setenv("APP_SECRET_KEY", "prod-custom-32-byte-secret-key")
	if err := ValidateProductionSecret(); err != nil {
		t.Fatalf("expected nil with APP_SECRET_KEY, got %v", err)
	}
}

func TestSignAndVerifyHMAC(t *testing.T) {
	payload := "file=12&exp=1900000000&dl=1"
	sig := SignHMAC(payload, "hmac-secret")
	if !VerifyHMAC(payload, sig, "hmac-secret") {
		t.Fatal("expected HMAC verification to pass")
	}
	if VerifyHMAC(payload+"x", sig, "hmac-secret") {
		t.Fatal("expected tampered payload to fail verification")
	}
	if VerifyHMAC(payload, sig, "other-secret") {
		t.Fatal("expected wrong secret to fail verification")
	}
}

func TestDecryptWithFallback(t *testing.T) {
	plain := "rustfsadmin"
	// 模拟历史环境在未配置 APP_SECRET_KEY 时使用 DevFallbackSecret 加密
	legacyEnc, err := Encrypt(plain, DevFallbackSecret)
	if err != nil {
		t.Fatalf("Encrypt legacy failed: %v", err)
	}

	// 模拟后来在 .env 中新增了全新的 APP_SECRET_KEY
	t.Setenv("APP_SECRET_KEY", "new-prod-app-secret-key-2026-abcdef")
	t.Setenv("AGENT_SECRET_KEY", "")
	t.Setenv("JWT_SECRET", "new-jwt-secret-key-2026")

	if _, err := Decrypt(legacyEnc, ""); err == nil {
		t.Fatal("expected primary Decrypt to fail after APP_SECRET_KEY rotation")
	}
	got, usedFallback, err := DecryptWithFallback(legacyEnc)
	if err != nil || got != plain || !usedFallback {
		t.Fatalf("DecryptWithFallback unexpected result: got=%q usedFallback=%v err=%v", got, usedFallback, err)
	}

	// 使用新主密钥加密的密文不应触发回退
	newEnc, err := Encrypt(plain, "")
	if err != nil {
		t.Fatalf("Encrypt new failed: %v", err)
	}
	gotNew, usedFallbackNew, err := DecryptWithFallback(newEnc)
	if err != nil || gotNew != plain || usedFallbackNew {
		t.Fatalf("expected direct decrypt without fallback: got=%q usedFallback=%v err=%v", gotNew, usedFallbackNew, err)
	}
}
