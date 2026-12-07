package service

import (
	"log/slog"
	"math"
	"time"

	"zev-go/modules/agent/dto"
	"zev-go/modules/agent/entity"
	"zev-go/pkg/datascope"

	"gorm.io/gorm"
)

const (
	dashboardWindowDays = 7
	dashboardTopLimit   = 5
)

// DashboardService 聚合 Agent 子系统运行态势指标（近 7 天 + 当前实时态），严格遵循 DataScope 行级数据隔离
type DashboardService struct {
	db      *gorm.DB
	nowFunc func() time.Time
}

func NewDashboardService(db *gorm.DB) *DashboardService {
	return &DashboardService{
		db:      db,
		nowFunc: time.Now,
	}
}

// GetSummary 获取当前请求数据权限范围内的 Agent 子系统运行态势聚合摘要（纯只读查询）
func (s *DashboardService) GetSummary(scope *datascope.Scope) (*dto.AgentDashboardSummaryRes, error) {
	now := time.Now()
	if s.nowFunc != nil {
		now = s.nowFunc()
	}
	// 近 7 天（含今天）：取本地时区 6 天前的零点作为时间窗口起点，与 system 模块仪表盘保持统一口径
	since7d := startOfLocalDay(now.AddDate(0, 0, -(dashboardWindowDays - 1)))

	res := &dto.AgentDashboardSummaryRes{
		TopAgents: make([]dto.AgentDashboardTopItem, 0),
	}
	if s.db == nil {
		return res, nil
	}

	defaultScope := datascope.Apply(scope, datascope.Options{})

	// 1. 已配置智能体与模型供应商总数
	if err := s.db.Model(&entity.AgentDefinition{}).Scopes(defaultScope).Count(&res.AgentTotal).Error; err != nil {
		return nil, err
	}
	if err := s.db.Model(&entity.AgentProvider{}).Scopes(defaultScope).Count(&res.ProviderTotal).Error; err != nil {
		return nil, err
	}

	// 2. 当前实时活跃态：正在执行或等待人工审批的会话数、待人工审批事项数
	if err := s.db.Model(&entity.AgentRun{}).
		Scopes(defaultScope).
		Where("status IN ?", []string{"running", "waiting_approval"}).
		Count(&res.RunningCount).Error; err != nil {
		return nil, err
	}

	// 为什么在读取侧同时校验 expires_at：保持接口纯只读无写副作用，同时避免已超时但尚未被列表查询惰性清理的挂起单计入实时待办
	if err := s.db.Model(&entity.AgentApproval{}).
		Scopes(defaultScope).
		Where("status = ? AND (expires_at > ? OR expires_at = ?)", "pending", now, time.Time{}).
		Count(&res.PendingApprovals).Error; err != nil {
		return nil, err
	}

	// 3. 近 7 天运行会话单次聚合（合并总次数、成功/失败数、累计 Token 与已结束会话耗时，避免多次扫表）
	// 为什么仅对已结束会话计算平均耗时：running / waiting_approval 会话尚未落库最终耗时（默认 0ms），计入分母会稀释高并发下的真实均值
	type runAggRow struct {
		RunTotal         int64 `gorm:"column:run_total"`
		CompletedCount   int64 `gorm:"column:completed_count"`
		FailedCount      int64 `gorm:"column:failed_count"`
		TotalTokens      int64 `gorm:"column:total_tokens"`
		FinishedCount    int64 `gorm:"column:finished_count"`
		FinishedDuration int64 `gorm:"column:finished_duration"`
	}
	var runAgg runAggRow
	err := s.db.Model(&entity.AgentRun{}).
		Scopes(defaultScope).
		Select(
			"COUNT(*) AS run_total, "+
				"COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_count, "+
				"COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed_count, "+
				"CAST(COALESCE(SUM(total_tokens), 0) AS BIGINT) AS total_tokens, "+
				"COALESCE(SUM(CASE WHEN status NOT IN ('running', 'waiting_approval') THEN 1 ELSE 0 END), 0) AS finished_count, "+
				"CAST(COALESCE(SUM(CASE WHEN status NOT IN ('running', 'waiting_approval') THEN duration_ms ELSE 0 END), 0) AS BIGINT) AS finished_duration",
		).
		Where("created_at >= ?", since7d).
		Scan(&runAgg).Error
	if err != nil {
		return nil, err
	}
	res.RunTotal7d = runAgg.RunTotal
	res.CompletedCount7d = runAgg.CompletedCount
	res.FailedCount7d = runAgg.FailedCount
	res.TotalTokens7d = runAgg.TotalTokens
	if runAgg.FinishedCount > 0 {
		res.AvgDurationMs7d = int64(math.Round(float64(runAgg.FinishedDuration) / float64(runAgg.FinishedCount)))
	}

	// 4. 近 7 天执行轨迹 Span 总数与工具调用 Span 次数
	// 为什么必须 JOIN agent_runs：agent_run_spans 表自身无 dept_id / created_by 列，需关联未删除的父 Run 以严格继承 DataScope 隔离
	type spanAggRow struct {
		SpanTotal     int64 `gorm:"column:span_total"`
		ToolSpanCount int64 `gorm:"column:tool_span_count"`
	}
	var spanAgg spanAggRow
	spanScope := datascope.Apply(scope, datascope.Options{TableAlias: "agent_runs"})
	err = s.db.Model(&entity.AgentRunSpan{}).
		Joins("JOIN agent_runs ON agent_runs.id = agent_run_spans.run_id AND agent_runs.deleted_at IS NULL").
		Scopes(spanScope).
		Select(
			"COUNT(*) AS span_total, "+
				"COALESCE(SUM(CASE WHEN agent_run_spans.span_type = 'tool' THEN 1 ELSE 0 END), 0) AS tool_span_count",
		).
		Where("agent_run_spans.created_at >= ?", since7d).
		Scan(&spanAgg).Error
	if err != nil {
		return nil, err
	}
	res.SpanTotal7d = spanAgg.SpanTotal
	res.ToolSpanCount7d = spanAgg.ToolSpanCount

	// 5. 近 7 天调用量 Top 5 智能体（GROUP BY 单次聚合 + 1 次 IN 批量补齐最新名称，杜绝 N+1 查询）
	type topAgentRow struct {
		AgentID          int64  `gorm:"column:agent_id"`
		SnapshotName     string `gorm:"column:snapshot_name"`
		RunCount         int64  `gorm:"column:run_count"`
		FailedCount      int64  `gorm:"column:failed_count"`
		TotalTokens      int64  `gorm:"column:total_tokens"`
		FinishedCount    int64  `gorm:"column:finished_count"`
		FinishedDuration int64  `gorm:"column:finished_duration"`
	}
	var topRows []topAgentRow
	err = s.db.Model(&entity.AgentRun{}).
		Scopes(defaultScope).
		Select(
			"agent_id, "+
				"COALESCE(MAX(agent_name), '') AS snapshot_name, "+
				"COUNT(*) AS run_count, "+
				"COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed_count, "+
				"CAST(COALESCE(SUM(total_tokens), 0) AS BIGINT) AS total_tokens, "+
				"COALESCE(SUM(CASE WHEN status NOT IN ('running', 'waiting_approval') THEN 1 ELSE 0 END), 0) AS finished_count, "+
				"CAST(COALESCE(SUM(CASE WHEN status NOT IN ('running', 'waiting_approval') THEN duration_ms ELSE 0 END), 0) AS BIGINT) AS finished_duration",
		).
		Where("created_at >= ? AND agent_id > 0", since7d).
		Group("agent_id").
		Order("run_count DESC, total_tokens DESC, agent_id ASC").
		Limit(dashboardTopLimit).
		Scan(&topRows).Error
	if err != nil {
		return nil, err
	}

	if len(topRows) > 0 {
		agentIDs := make([]int64, 0, len(topRows))
		for _, r := range topRows {
			agentIDs = append(agentIDs, r.AgentID)
		}
		var defs []struct {
			ID   int64  `gorm:"column:id"`
			Name string `gorm:"column:name"`
		}
		latestNames := make(map[int64]string, len(topRows))
		if err := s.db.Model(&entity.AgentDefinition{}).
			Scopes(defaultScope).
			Select("id, name").
			Where("id IN ?", agentIDs).
			Scan(&defs).Error; err != nil {
			slog.Warn("批量回查智能体最新名称失败，降级使用历史快照名称", "agentIDs", agentIDs, "err", err)
		} else {
			for _, d := range defs {
				if d.Name != "" {
					latestNames[d.ID] = d.Name
				}
			}
		}

		res.TopAgents = make([]dto.AgentDashboardTopItem, 0, len(topRows))
		for _, r := range topRows {
			name := latestNames[r.AgentID]
			if name == "" {
				name = r.SnapshotName
			}
			var avgDur int64
			if r.FinishedCount > 0 {
				avgDur = int64(math.Round(float64(r.FinishedDuration) / float64(r.FinishedCount)))
			}
			res.TopAgents = append(res.TopAgents, dto.AgentDashboardTopItem{
				AgentID:       r.AgentID,
				AgentName:     name,
				RunCount:      r.RunCount,
				FailedCount:   r.FailedCount,
				TotalTokens:   r.TotalTokens,
				AvgDurationMs: avgDur,
			})
		}
	}

	return res, nil
}

// startOfLocalDay 返回给定时间所属时区的当天零点
func startOfLocalDay(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, t.Location())
}
