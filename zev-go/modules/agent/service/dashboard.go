package service

import (
	"log/slog"
	"math"
	"sort"
	"time"

	"zev-go/modules/agent/dto"
	"zev-go/modules/agent/entity"
	"zev-go/pkg/datascope"

	"gorm.io/gorm"
)

const (
	dashboardWindowDays   = 7
	dashboardTopLimit     = 5
	dashboardRecentLimit  = 8
	dashboardHeartbeatHrs = 24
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
	loc := now.Location()
	// 近 7 天（含今天）：取本地时区 6 天前的零点作为时间窗口起点，与 system 模块仪表盘保持统一口径
	since7d := startOfLocalDay(now.AddDate(0, 0, -(dashboardWindowDays - 1)))

	res := &dto.AgentDashboardSummaryRes{
		TopAgents:        make([]dto.AgentDashboardTopItem, 0),
		DailyTrends:      make([]dto.AgentDailyTrendItem, 0),
		HourlyHeartbeats: make([]dto.AgentHourlyHeartbeatItem, 0),
		ProviderMetrics:  make([]dto.AgentProviderMetricItem, 0),
		RecentRuns:       make([]dto.AgentDashboardRunItem, 0),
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

	// 6. 近 7 日趋势、24h AI 心跳与供应商负载聚合（拉取轻量时间/状态列在 Go 侧按本地时区桶汇总，兼顾 PG 与单测内存驱动）
	type runSeriesRow struct {
		ID          uint      `gorm:"column:id"`
		ProviderID  uint      `gorm:"column:provider_id"`
		Status      string    `gorm:"column:status"`
		TotalTokens int       `gorm:"column:total_tokens"`
		DurationMs  int64     `gorm:"column:duration_ms"`
		CreatedAt   time.Time `gorm:"column:created_at"`
	}
	var runSeries []runSeriesRow
	if err := s.db.Model(&entity.AgentRun{}).
		Scopes(defaultScope).
		Select("id, provider_id, status, total_tokens, duration_ms, created_at").
		Where("created_at >= ?", since7d).
		Scan(&runSeries).Error; err != nil {
		return nil, err
	}

	type toolSpanTimeRow struct {
		CreatedAt time.Time `gorm:"column:created_at"`
	}
	var toolSpanTimes []toolSpanTimeRow
	if err := s.db.Model(&entity.AgentRunSpan{}).
		Joins("JOIN agent_runs ON agent_runs.id = agent_run_spans.run_id AND agent_runs.deleted_at IS NULL").
		Scopes(spanScope).
		Select("agent_run_spans.created_at").
		Where("agent_run_spans.created_at >= ? AND agent_run_spans.span_type = ?", since7d, "tool").
		Scan(&toolSpanTimes).Error; err != nil {
		return nil, err
	}

	// 初始化 7 天日历桶
	dayIndex := make(map[string]int, dashboardWindowDays)
	res.DailyTrends = make([]dto.AgentDailyTrendItem, dashboardWindowDays)
	for i := 0; i < dashboardWindowDays; i++ {
		d := since7d.AddDate(0, 0, i)
		key := d.In(loc).Format(time.DateOnly)
		dayIndex[key] = i
		res.DailyTrends[i] = dto.AgentDailyTrendItem{
			Date: d.In(loc).Format("01-02"),
		}
	}

	// 初始化 24 小时心跳桶
	currentHour := now.In(loc).Truncate(time.Hour)
	hourStart := currentHour.Add(-time.Duration(dashboardHeartbeatHrs-1) * time.Hour)
	hourIndex := make(map[int64]int, dashboardHeartbeatHrs)
	res.HourlyHeartbeats = make([]dto.AgentHourlyHeartbeatItem, dashboardHeartbeatHrs)
	for i := 0; i < dashboardHeartbeatHrs; i++ {
		h := hourStart.Add(time.Duration(i) * time.Hour)
		hourIndex[h.Unix()] = i
		res.HourlyHeartbeats[i] = dto.AgentHourlyHeartbeatItem{
			Hour: h.Format("15:00"),
		}
	}

	type providerStatAcc struct {
		runCount      int64
		failedCount   int64
		totalTokens   int64
		finishedCount int64
		finishedDur   int64
	}
	providerAcc := make(map[uint]*providerStatAcc)

	for _, r := range runSeries {
		localCreated := r.CreatedAt.In(loc)
		dayKey := localCreated.Format(time.DateOnly)
		if idx, ok := dayIndex[dayKey]; ok {
			switch r.Status {
			case "completed":
				res.DailyTrends[idx].Completed++
			case "failed":
				res.DailyTrends[idx].Failed++
			}
			res.DailyTrends[idx].Tokens += int64(r.TotalTokens)
		}

		hourKey := localCreated.Truncate(time.Hour).Unix()
		if idx, ok := hourIndex[hourKey]; ok {
			res.HourlyHeartbeats[idx].Total++
			if r.Status == "failed" {
				res.HourlyHeartbeats[idx].Failed++
			}
			res.HourlyHeartbeats[idx].Tokens += int64(r.TotalTokens)
		}

		if r.ProviderID > 0 {
			acc, ok := providerAcc[r.ProviderID]
			if !ok {
				acc = &providerStatAcc{}
				providerAcc[r.ProviderID] = acc
			}
			acc.runCount++
			if r.Status == "failed" {
				acc.failedCount++
			}
			acc.totalTokens += int64(r.TotalTokens)
			if r.Status != "running" && r.Status != "waiting_approval" {
				acc.finishedCount++
				acc.finishedDur += r.DurationMs
			}
		}
	}

	for _, sp := range toolSpanTimes {
		dayKey := sp.CreatedAt.In(loc).Format(time.DateOnly)
		if idx, ok := dayIndex[dayKey]; ok {
			res.DailyTrends[idx].ToolSpans++
		}
	}

	// 7. 汇总各模型供应商运行健康指标
	type providerRow struct {
		ID           uint   `gorm:"column:id"`
		Name         string `gorm:"column:name"`
		ProviderType string `gorm:"column:provider_type"`
		Status       int    `gorm:"column:status"`
	}
	var providers []providerRow
	if err := s.db.Model(&entity.AgentProvider{}).
		Scopes(defaultScope).
		Select("id, name, provider_type, status").
		Order("status ASC, id ASC").
		Scan(&providers).Error; err != nil {
		return nil, err
	}
	res.ProviderMetrics = make([]dto.AgentProviderMetricItem, 0, len(providers))
	for _, p := range providers {
		item := dto.AgentProviderMetricItem{
			ProviderID:   p.ID,
			ProviderName: p.Name,
			ProviderType: p.ProviderType,
			Status:       p.Status,
		}
		if acc, ok := providerAcc[p.ID]; ok {
			item.RunCount = acc.runCount
			item.FailedCount = acc.failedCount
			item.TotalTokens = acc.totalTokens
			if acc.finishedCount > 0 {
				item.AvgDurationMs = int64(math.Round(float64(acc.finishedDur) / float64(acc.finishedCount)))
			}
		}
		res.ProviderMetrics = append(res.ProviderMetrics, item)
	}
	sort.SliceStable(res.ProviderMetrics, func(i, j int) bool {
		if res.ProviderMetrics[i].RunCount != res.ProviderMetrics[j].RunCount {
			return res.ProviderMetrics[i].RunCount > res.ProviderMetrics[j].RunCount
		}
		if res.ProviderMetrics[i].TotalTokens != res.ProviderMetrics[j].TotalTokens {
			return res.ProviderMetrics[i].TotalTokens > res.ProviderMetrics[j].TotalTokens
		}
		return res.ProviderMetrics[i].ProviderID < res.ProviderMetrics[j].ProviderID
	})

	// 8. 最近 8 条真实执行轨迹摘要（支持前端点击一键钻取 Span 瀑布流）
	var recentRows []entity.AgentRun
	if err := s.db.Model(&entity.AgentRun{}).
		Scopes(defaultScope).
		Select("id, agent_id, agent_name, model, status, step_count, total_tokens, duration_ms, input_summary, created_at").
		Order("id DESC").
		Limit(dashboardRecentLimit).
		Find(&recentRows).Error; err != nil {
		return nil, err
	}
	res.RecentRuns = make([]dto.AgentDashboardRunItem, 0, len(recentRows))
	for _, r := range recentRows {
		res.RecentRuns = append(res.RecentRuns, dto.AgentDashboardRunItem{
			ID:           r.ID,
			AgentID:      r.AgentID,
			AgentName:    r.AgentName,
			Model:        r.ModelName,
			Status:       r.Status,
			StepCount:    r.StepCount,
			TotalTokens:  r.TotalTokens,
			DurationMs:   r.DurationMs,
			InputSummary: r.InputSummary,
			CreatedAt:    r.CreatedAt,
		})
	}

	// 9. 评测质量摘要（评测集总数 + 最近一次已完成回归通过率）
	if err := s.db.Model(&entity.AgentEvalDataset{}).
		Scopes(defaultScope).
		Count(&res.EvalSummary.DatasetTotal).Error; err != nil {
		return nil, err
	}
	var latestEval []struct {
		PassRate float64 `gorm:"column:pass_rate"`
	}
	if err := s.db.Model(&entity.AgentEvalRun{}).
		Scopes(defaultScope).
		Select("pass_rate").
		Where("status = ?", "completed").
		Order("id DESC").
		Limit(1).
		Scan(&latestEval).Error; err != nil {
		return nil, err
	}
	if len(latestEval) > 0 {
		res.EvalSummary.LatestPassRate = latestEval[0].PassRate
		res.EvalSummary.HasCompletedEval = true
	}

	return res, nil
}

// startOfLocalDay 返回给定时间所属时区的当天零点
func startOfLocalDay(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, t.Location())
}
