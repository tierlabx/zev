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
