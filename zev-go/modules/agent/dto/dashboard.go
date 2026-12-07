package dto

// AgentDashboardTopItem 近 7 天智能体调用量排行单项
type AgentDashboardTopItem struct {
	AgentID       int64  `json:"agentId"`
	AgentName     string `json:"agentName"`
	RunCount      int64  `json:"runCount"`
	FailedCount   int64  `json:"failedCount"`
	TotalTokens   int64  `json:"totalTokens"`
	AvgDurationMs int64  `json:"avgDurationMs"`
}

// AgentDashboardSummaryRes Agent 子系统运行态势聚合摘要（近 7 天 + 当前实时态）
type AgentDashboardSummaryRes struct {
	AgentTotal       int64                   `json:"agentTotal"`
	ProviderTotal    int64                   `json:"providerTotal"`
	RunTotal7d       int64                   `json:"runTotal7d"`
	RunningCount     int64                   `json:"runningCount"`
	CompletedCount7d int64                   `json:"completedCount7d"`
	FailedCount7d    int64                   `json:"failedCount7d"`
	TotalTokens7d    int64                   `json:"totalTokens7d"`
	AvgDurationMs7d  int64                   `json:"avgDurationMs7d"`
	SpanTotal7d      int64                   `json:"spanTotal7d"`
	ToolSpanCount7d  int64                   `json:"toolSpanCount7d"`
	PendingApprovals int64                   `json:"pendingApprovals"`
	TopAgents        []AgentDashboardTopItem `json:"topAgents"`
}
