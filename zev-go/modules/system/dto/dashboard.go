package dto

// DashboardHeartbeatRes 近 24 小时按小时聚合的服务操作心跳，用于态势心跳脉冲条
type DashboardHeartbeatRes struct {
	Hour   string `json:"hour"`
	Total  int64  `json:"total"`
	Failed int64  `json:"failed"`
}

type DashboardHealthRes struct {
	APIUsage    int `json:"apiUsage"`
	DBResponse  int `json:"dbResponse"`
	DBLatency   int `json:"dbLatency"` // 数据库 Ping 耗时(ms)
	MemoryUsage int `json:"memoryUsage"`
	CPUUsage    int `json:"cpuUsage"`
}

type DashboardRes struct {
	Heartbeats []DashboardHeartbeatRes `json:"heartbeats"`
	Health     DashboardHealthRes      `json:"health"`
}
