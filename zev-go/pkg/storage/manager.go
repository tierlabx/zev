package storage

import (
	"fmt"
	"strings"
	"sync"
)

type cachedDriver struct {
	version int64
	driver  Driver
}

// Manager 维护按配置 ID + 版本缓存的存储驱动实例，支持配置变更时零重启热切换
type Manager struct {
	mu      sync.RWMutex
	drivers map[uint]*cachedDriver
}

// NewManager 创建线程安全的存储驱动管理器
func NewManager() *Manager {
	return &Manager{
		drivers: make(map[uint]*cachedDriver),
	}
}

// BuildDriver 根据配置构造全新存储驱动实例（不写入缓存，适用于探活测试等临时连接）
func BuildDriver(cfg Config) (Driver, error) {
	switch strings.ToLower(strings.TrimSpace(cfg.Driver)) {
	case DriverLocal:
		return NewLocalDriver(cfg.BasePath)
	case DriverS3:
		return NewS3Driver(cfg)
	default:
		return nil, fmt.Errorf("不支持的存储驱动类型: %s", cfg.Driver)
	}
}

// GetDriver 获取或按最新配置重建存储驱动；当 cfg.ID > 0 时按 Version 缓存复用
func (m *Manager) GetDriver(cfg Config) (Driver, error) {
	if cfg.ID == 0 {
		return BuildDriver(cfg)
	}

	m.mu.RLock()
	entry, ok := m.drivers[cfg.ID]
	m.mu.RUnlock()
	if ok && entry.version == cfg.Version && entry.driver != nil {
		return entry.driver, nil
	}

	drv, err := BuildDriver(cfg)
	if err != nil {
		return nil, err
	}

	m.mu.Lock()
	m.drivers[cfg.ID] = &cachedDriver{
		version: cfg.Version,
		driver:  drv,
	}
	m.mu.Unlock()
	return drv, nil
}

// Invalidate 在存储配置更新、禁用或删除时主动失效缓存实例
func (m *Manager) Invalidate(configID uint) {
	if configID == 0 {
		return
	}
	m.mu.Lock()
	delete(m.drivers, configID)
	m.mu.Unlock()
}
