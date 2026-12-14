package runtime

import (
	"slices"
	"sync"
	"time"

	"zev-go/pkg/datascope"
)

// TelemetryEvent 描述 Agent 运行期向 3D 态势大屏推送的实时遥测事件
type TelemetryEvent struct {
	EventType  string    `json:"eventType"` // run_started / llm_step / tool_call / guardrail / approval_required / approval_resolved / run_completed / run_failed
	RunID      uint      `json:"runId"`
	AgentID    uint      `json:"agentId"`
	AgentName  string    `json:"agentName"`
	Model      string    `json:"model,omitempty"`
	NodeID     string    `json:"nodeId"`  // core / agent / tools / audit / guard
	Channel    string    `json:"channel"` // agent / tool / event / error
	Status     string    `json:"status"`
	Summary    string    `json:"summary,omitempty"`
	Tokens     int       `json:"tokens,omitempty"`
	DurationMs int64     `json:"durationMs,omitempty"`
	Timestamp  time.Time `json:"timestamp"`
}

type telemetrySub struct {
	scope *datascope.Scope
	ch    chan TelemetryEvent
}

const telemetryBufferSize = 32

// TelemetryHub 维护在线 3D 态势大屏的 SSE 订阅连接，并按 DataScope 隔离定向投递事件
type TelemetryHub struct {
	mu     sync.RWMutex
	subs   map[uint]*telemetrySub
	seq    uint
	closed bool
}

// NewTelemetryHub 创建实时态势遥测广播总线
func NewTelemetryHub() *TelemetryHub {
	return &TelemetryHub{
		subs: make(map[uint]*telemetrySub),
	}
}

// Subscribe 注册一个带 DataScope 约束的态势 SSE 订阅通道并返回注销函数
func (h *TelemetryHub) Subscribe(scope *datascope.Scope) (<-chan TelemetryEvent, func()) {
	ch := make(chan TelemetryEvent, telemetryBufferSize)
	h.mu.Lock()
	if h.closed {
		h.mu.Unlock()
		close(ch)
		return ch, func() {}
	}
	h.seq++
	id := h.seq
	h.subs[id] = &telemetrySub{
		scope: cloneScope(scope),
		ch:    ch,
	}
	h.mu.Unlock()

	var once sync.Once
	cancel := func() {
		once.Do(func() {
			h.mu.Lock()
			defer h.mu.Unlock()
			if sub, exists := h.subs[id]; exists {
				delete(h.subs, id)
				close(sub.ch)
			}
		})
	}
	return ch, cancel
}

// Publish 向拥有对应 deptID / createdBy 数据权限的在线订阅者非阻塞广播态势事件
func (h *TelemetryHub) Publish(deptID, createdBy uint, evt TelemetryEvent) {
	if evt.Timestamp.IsZero() {
		evt.Timestamp = time.Now()
	}
	h.mu.RLock()
	defer h.mu.RUnlock()
	if h.closed {
		return
	}
	for _, sub := range h.subs {
		if !canReceiveTelemetry(sub.scope, deptID, createdBy) {
			continue
		}
		select {
		case sub.ch <- evt:
		default:
			// 慢消费者丢弃最新脉冲，避免阻塞运行期主循环
		}
	}
}

// Close 关闭总线并释放所有订阅者通道
func (h *TelemetryHub) Close() {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.closed {
		return
	}
	h.closed = true
	for id, sub := range h.subs {
		delete(h.subs, id)
		close(sub.ch)
	}
}

func canReceiveTelemetry(scope *datascope.Scope, deptID, createdBy uint) bool {
	if scope == nil {
		return false
	}
	if scope.IsSuperAdmin || scope.AllData || scope.DataScope == datascope.ScopeAll {
		return true
	}
	if scope.IncludeSelf && createdBy > 0 && scope.UserID == createdBy {
		return true
	}
	if deptID > 0 && slices.Contains(scope.DeptIDs, deptID) {
		return true
	}
	return false
}

func cloneScope(src *datascope.Scope) *datascope.Scope {
	if src == nil {
		return nil
	}
	cp := *src
	if len(src.DeptIDs) > 0 {
		cp.DeptIDs = append([]uint(nil), src.DeptIDs...)
	}
	return &cp
}
