package service

import (
	"time"

	"zev-go/modules/system/dto"
	"zev-go/modules/system/entity"
	"zev-go/pkg/datascope"

	"github.com/shirou/gopsutil/v3/cpu"
	"github.com/shirou/gopsutil/v3/mem"
	"gorm.io/gorm"
)

type DashboardService struct {
	DB *gorm.DB
}

func NewDashboardService(db *gorm.DB) *DashboardService {
	return &DashboardService{DB: db}
}

func (s *DashboardService) GetDashboardData(scope *datascope.Scope) (*dto.DashboardRes, error) {
	// 操作日志按操作人及其所属部门进行数据范围隔离
	logScope := datascope.Apply(scope, datascope.Options{
		DeptColumn: "dept_id",
		UserColumn: "user_id",
	})

	// 仅统计近 24 小时服务操作心跳 + 主机与数据库实时健康指标
	now := time.Now()
	since := now.Truncate(time.Hour).Add(-23 * time.Hour)
	opers := hourlyCounts(s.DB, &entity.SysOperLog{}, "created_at", failedByStatus, logScope, since)

	return &dto.DashboardRes{
		Heartbeats: buildHeartbeats(now, opers),
		Health:     s.collectHealth(),
	}, nil
}

// collectHealth 采集主机与数据库的实时健康指标
func (s *DashboardService) collectHealth() dto.DashboardHealthRes {
	var memoryUsage, cpuUsage int
	if v, err := mem.VirtualMemory(); err == nil {
		memoryUsage = int(v.UsedPercent)
	}
	if percents, err := cpu.Percent(0, false); err == nil && len(percents) > 0 {
		cpuUsage = int(percents[0])
	}

	// 数据库连通率 + Ping 耗时；连接失败时连通率记 0
	dbResponse, dbLatency := 0, 0
	if sqlDB, err := s.DB.DB(); err == nil {
		start := time.Now()
		if err := sqlDB.Ping(); err == nil {
			dbResponse = 100
			dbLatency = int(time.Since(start).Milliseconds())
		}
	}

	return dto.DashboardHealthRes{
		APIUsage:    99, // 真实 API 可用率需借助 Prometheus 等工具，此处保留定值
		DBResponse:  dbResponse,
		DBLatency:   dbLatency,
		MemoryUsage: memoryUsage,
		CPUUsage:    cpuUsage,
	}
}
