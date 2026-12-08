package storage

import "testing"

func TestManager_CacheVersionAndInvalidate(t *testing.T) {
	mgr := NewManager()
	dir1 := t.TempDir()
	dir2 := t.TempDir()

	drv1, err := mgr.GetDriver(Config{ID: 1, Version: 100, Driver: DriverLocal, BasePath: dir1})
	if err != nil {
		t.Fatalf("GetDriver 1 failed: %v", err)
	}
	drv1Cached, err := mgr.GetDriver(Config{ID: 1, Version: 100, Driver: DriverLocal, BasePath: dir1})
	if err != nil {
		t.Fatalf("GetDriver 1 cached failed: %v", err)
	}
	if drv1 != drv1Cached {
		t.Fatal("expected same cached driver instance for identical version")
	}

	// 版本变化触发重建（热切换）
	drv2, err := mgr.GetDriver(Config{ID: 1, Version: 200, Driver: DriverLocal, BasePath: dir2})
	if err != nil {
		t.Fatalf("GetDriver version bump failed: %v", err)
	}
	if drv2 == drv1 {
		t.Fatal("expected rebuilt driver instance when version changes")
	}

	mgr.Invalidate(1)
	drv3, err := mgr.GetDriver(Config{ID: 1, Version: 200, Driver: DriverLocal, BasePath: dir2})
	if err != nil {
		t.Fatalf("GetDriver after invalidate failed: %v", err)
	}
	if drv3 == drv2 {
		t.Fatal("expected fresh driver instance after Invalidate")
	}
}
