package dto

import "time"

// AgentDashboardTopItem 近 7 天智能体调用量排行单项
type AgentDashboardTopItem struct {
	AgentID       int64  `json:"agentId"`
	AgentName     string `json:"agentName"`
	RunCount      int64  `json:"runCount"`
	FailedCount   int64  `json:"failedCount"`
	TotalTokens   int64  `json:"totalTokens"`
	AvgDurationMs int64  `json:"avgDurationMs"`
}

// AgentDailyTrendItem 近 7 天按日聚合的 AI 执行趋势
type AgentDailyTrendItem struct {
	Date      string `json:"date"`
	Completed int64  `json:"completed"`
	ToolSpans int64  `json:"toolSpans"`
	Failed    int64  `json:"failed"`
	Tokens    int64  `json:"tokens"`
}

// AgentHourlyHeartbeatItem 近 24 小时按小时聚合的 AI 执行心跳
type AgentHourlyHeartbeatItem struct {
	Hour   string `json:"hour"`
	Total  int64  `json:"total"`
	Failed int64  `json:"failed"`
	Tokens int64  `json:"tokens"`
}

// AgentProviderMetricItem 模型网关供应商近 7 天运行负载与健康摘要
type AgentProviderMetricItem struct {
	ProviderID    uint   `json:"providerId"`
	ProviderName  string `json:"providerName"`
	ProviderType  string `json:"providerType"`
	Status        int    `json:"status"`
	RunCount      int64  `json:"runCount"`
	FailedCount   int64  `json:"failedCount"`
	TotalTokens   int64  `json:"totalTokens"`
	AvgDurationMs int64  `json:"avgDurationMs"`
}

// AgentDashboardRunItem 最近一次执行会话摘要（供 3D 态势右侧实时轨迹与快速 Trace 钻取）
type AgentDashboardRunItem struct {
	ID           uint      `json:"id"`
	AgentID      uint      `json:"agentId"`
	AgentName    string    `json:"agentName"`
	Model        string    `json:"model"`
	Status       string    `json:"status"`
	StepCount    int       `json:"stepCount"`
	TotalTokens  int       `json:"totalTokens"`
	DurationMs   int64     `json:"durationMs"`
	InputSummary string    `json:"inputSummary"`
	CreatedAt    time.Time `json:"createdAt"`
}

// AgentDashboardEvalSummary 评测与质量回归摘要
type AgentDashboardEvalSummary struct {
	DatasetTotal     int64   `json:"datasetTotal"`
	LatestPassRate   float64 `json:"latestPassRate"`
	HasCompletedEval bool    `json:"hasCompletedEval"`
}

// AgentDashboardSummaryRes Agent 子系统运行态势聚合摘要（近 7 天 + 当前实时态）
type AgentDashboardSummaryRes struct {
	AgentTotal       int64                      `json:"agentTotal"`
	ProviderTotal    int64                      `json:"providerTotal"`
	RunTotal7d       int64                      `json:"runTotal7d"`
	RunningCount     int64                      `json:"runningCount"`
	CompletedCount7d int64                      `json:"completedCount7d"`
	FailedCount7d    int64                      `json:"failedCount7d"`
	TotalTokens7d    int64                      `json:"totalTokens7d"`
	AvgDurationMs7d  int64                      `json:"avgDurationMs7d"`
	SpanTotal7d      int64                      `json:"spanTotal7d"`
	ToolSpanCount7d  int64                      `json:"toolSpanCount7d"`
	PendingApprovals int64                      `json:"pendingApprovals"`
	TopAgents        []AgentDashboardTopItem    `json:"topAgents"`
	DailyTrends      []AgentDailyTrendItem      `json:"dailyTrends"`
	HourlyHeartbeats []AgentHourlyHeartbeatItem `json:"hourlyHeartbeats"`
	ProviderMetrics  []AgentProviderMetricItem  `json:"providerMetrics"`
	RecentRuns       []AgentDashboardRunItem    `json:"recentRuns"`
	EvalSummary      AgentDashboardEvalSummary  `json:"evalSummary"`
}
