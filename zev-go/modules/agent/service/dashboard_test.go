package service

import (
	"bytes"
	"context"
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"reflect"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"zev-go/modules/agent/dto"
	"zev-go/modules/agent/entity"
	"zev-go/pkg/datascope"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func TestDashboardService_EmptyDatabaseZeroStateAndContractJSON(t *testing.T) {
	now := time.Date(2026, 12, 4, 15, 30, 0, 0, time.FixedZone("CST", 8*3600))
	store := &memDashboardStore{}
	db := openMemDashboardDB(t, store)

	svc := NewDashboardService(db)
	svc.nowFunc = func() time.Time { return now }

	adminScope := &datascope.Scope{
		UserID:       1,
		DeptID:       1,
		IsSuperAdmin: true,
		AllData:      true,
		DataScope:    datascope.ScopeAll,
	}

	got, err := svc.GetSummary(adminScope)
	if err != nil {
		t.Fatalf("GetSummary on empty db failed: %v", err)
	}
	assertZeroSummary(t, got, now)

	// 验证 JSON 序列化：空切片必须为 [] 而非 null，且所有字段名与前端契约严格一致
	rawJSON, err := json.Marshal(got)
	if err != nil {
		t.Fatalf("json.Marshal failed: %v", err)
	}
	jsonStr := string(rawJSON)
	for _, emptyField := range []string{`"topAgents":[]`, `"providerMetrics":[]`, `"recentRuns":[]`} {
		if !strings.Contains(jsonStr, emptyField) {
			t.Fatalf("expected %s, got: %s", emptyField, jsonStr)
		}
	}

	var decoded map[string]any
	if err := json.Unmarshal(rawJSON, &decoded); err != nil {
		t.Fatalf("json.Unmarshal failed: %v", err)
	}
	wantKeys := []string{
		"agentTotal",
		"avgDurationMs7d",
		"completedCount7d",
		"dailyTrends",
		"evalSummary",
		"failedCount7d",
		"hourlyHeartbeats",
		"pendingApprovals",
		"providerMetrics",
		"providerTotal",
		"recentRuns",
		"runTotal7d",
		"runningCount",
		"spanTotal7d",
		"toolSpanCount7d",
		"topAgents",
		"totalTokens7d",
	}
	gotKeys := make([]string, 0, len(decoded))
	for k := range decoded {
		gotKeys = append(gotKeys, k)
	}
	sort.Strings(gotKeys)
	if !slices.Equal(gotKeys, wantKeys) {
		t.Fatalf("JSON keys mismatch:\n got: %v\nwant: %v", gotKeys, wantKeys)
	}

	// 验证 nil Scope 与无有效角色 Scope 触发 1=0 默认拒绝并优雅返回零态
	for _, sc := range []*datascope.Scope{nil, {UserID: 99, DeptID: 10}} {
		deniedRes, err := svc.GetSummary(sc)
		if err != nil {
			t.Fatalf("GetSummary with restricted empty scope failed: %v", err)
		}
		assertZeroSummary(t, deniedRes, now)
	}
}

func TestDashboardService_Aggregates7dRealtimeSpansApprovalsAndTop5(t *testing.T) {
	loc := time.FixedZone("CST", 8*3600)
	now := time.Date(2026, 12, 4, 15, 30, 0, 0, loc)
	// 近 7 天起点：2026-11-28 00:00:00 +08:00
	day0 := time.Date(2026, 12, 4, 10, 0, 0, 0, loc)
	day2 := time.Date(2026, 12, 2, 9, 0, 0, 0, loc)
	day6Boundary := time.Date(2026, 11, 28, 0, 0, 0, 0, loc)
	day8Outside := time.Date(2026, 11, 26, 23, 59, 59, 0, loc)
	deletedAt := gorm.DeletedAt{Time: day0, Valid: true}

	store := &memDashboardStore{
		providers: []entity.AgentProvider{
			{Model: gorm.Model{ID: 1, CreatedAt: day2}, Name: "OpenAI", ProviderType: "openai", Status: 0, DeptID: 10, CreatedBy: 1},
			{Model: gorm.Model{ID: 2, CreatedAt: day2}, Name: "Anthropic", ProviderType: "anthropic", Status: 0, DeptID: 20, CreatedBy: 2},
			{Model: gorm.Model{ID: 3, CreatedAt: day2, DeletedAt: deletedAt}, Name: "DeletedProvider", ProviderType: "openai", Status: 0, DeptID: 10, CreatedBy: 1},
		},
		agents: []entity.AgentDefinition{
			// Agent 1 在定义表更新了新名称，应覆盖运行记录中的旧快照名
			{Model: gorm.Model{ID: 1, CreatedAt: day2}, Name: "架构巡检助手v2", Code: "arch", DeptID: 10, CreatedBy: 1},
			{Model: gorm.Model{ID: 2, CreatedAt: day2}, Name: "SQL审计专家", Code: "sql", DeptID: 10, CreatedBy: 1},
			{Model: gorm.Model{ID: 3, CreatedAt: day2}, Name: "日志排障助手", Code: "log", DeptID: 20, CreatedBy: 2},
			{Model: gorm.Model{ID: 4, CreatedAt: day2}, Name: "工单分派器", Code: "ticket", DeptID: 20, CreatedBy: 2},
			{Model: gorm.Model{ID: 5, CreatedAt: day2}, Name: "安全响应官", Code: "sec", DeptID: 10, CreatedBy: 1},
			// Agent 6 已被软删除，但近 7 天有历史运行记录，应不计入 agentTotal，但若进 Top5 回退使用快照名
			{Model: gorm.Model{ID: 6, CreatedAt: day2, DeletedAt: deletedAt}, Name: "已下线智能体", Code: "old", DeptID: 10, CreatedBy: 1},
		},
		runs: []entity.AgentRun{
			// Agent 1: 近 7 天 3 次（2 completed + 1 running），tokens = 300+500+0 = 800，已完成耗时 = (1000+1400)/2 = 1200ms
			{Model: gorm.Model{ID: 101, CreatedAt: day0}, AgentID: 1, ProviderID: 1, ModelName: "gpt-4o", AgentName: "架构巡检助手v1", Status: "completed", TotalTokens: 300, DurationMs: 1000, DeptID: 10, CreatedBy: 1},
			{Model: gorm.Model{ID: 102, CreatedAt: day6Boundary}, AgentID: 1, ProviderID: 1, ModelName: "gpt-4o", AgentName: "架构巡检助手v1", Status: "completed", TotalTokens: 500, DurationMs: 1400, DeptID: 10, CreatedBy: 1},
			{Model: gorm.Model{ID: 103, CreatedAt: day0}, AgentID: 1, ProviderID: 1, ModelName: "gpt-4o", AgentName: "架构巡检助手v1", Status: "running", TotalTokens: 0, DurationMs: 0, DeptID: 10, CreatedBy: 1},

			// Agent 2: 近 7 天 2 次（1 completed + 1 failed），tokens = 900，平均耗时 = (600+400)/2 = 500ms
			{Model: gorm.Model{ID: 104, CreatedAt: day2}, AgentID: 2, ProviderID: 1, ModelName: "gpt-4o-mini", AgentName: "SQL审计专家", Status: "completed", TotalTokens: 600, DurationMs: 600, DeptID: 10, CreatedBy: 1},
			{Model: gorm.Model{ID: 105, CreatedAt: day2}, AgentID: 2, ProviderID: 1, ModelName: "gpt-4o-mini", AgentName: "SQL审计专家", Status: "failed", TotalTokens: 300, DurationMs: 400, DeptID: 10, CreatedBy: 1},

			// Agent 3: 近 7 天 2 次（1 failed + 1 cancelled），tokens = 1200（同为 2 次但 token 高于 Agent 2，排行应在 Agent 2 前），平均耗时 = (800+200)/2 = 500ms
			{Model: gorm.Model{ID: 106, CreatedAt: day0}, AgentID: 3, ProviderID: 2, ModelName: "claude-sonnet-4", AgentName: "日志排障助手", Status: "failed", TotalTokens: 700, DurationMs: 800, DeptID: 20, CreatedBy: 2},
			{Model: gorm.Model{ID: 107, CreatedAt: day2}, AgentID: 3, ProviderID: 2, ModelName: "claude-sonnet-4", AgentName: "日志排障助手", Status: "cancelled", TotalTokens: 500, DurationMs: 200, DeptID: 20, CreatedBy: 2},

			// Agent 4: 近 7 天 1 次 waiting_approval（实时运行态 +1，尚未结束故平均耗时 0）
			{Model: gorm.Model{ID: 108, CreatedAt: day0}, AgentID: 4, ProviderID: 2, ModelName: "claude-sonnet-4", AgentName: "工单分派器", Status: "waiting_approval", TotalTokens: 150, DurationMs: 0, DeptID: 20, CreatedBy: 2},

			// Agent 6（定义已软删除）: 近 7 天 1 次 completed，tokens = 400，耗时 900ms（token 高于 Agent 5，应排第 5 名并回退快照名）
			{Model: gorm.Model{ID: 109, CreatedAt: day2}, AgentID: 6, ProviderID: 1, ModelName: "gpt-4o", AgentName: "历史快照智能体", Status: "completed", TotalTokens: 400, DurationMs: 900, DeptID: 10, CreatedBy: 1},

			// Agent 5: 近 7 天 1 次 completed，tokens = 100，耗时 300ms（第 6 名，验证 Top 5 截断）
			{Model: gorm.Model{ID: 110, CreatedAt: day2}, AgentID: 5, ProviderID: 1, ModelName: "gpt-4o", AgentName: "安全响应官", Status: "completed", TotalTokens: 100, DurationMs: 300, DeptID: 10, CreatedBy: 1},

			// 窗口外（8 天前）历史已完成记录：不应计入 7d 统计
			{Model: gorm.Model{ID: 111, CreatedAt: day8Outside}, AgentID: 5, ProviderID: 1, ModelName: "gpt-4o", AgentName: "安全响应官", Status: "completed", TotalTokens: 9999, DurationMs: 8000, DeptID: 10, CreatedBy: 1},

			// 已软删除的近 7 天运行记录：不应计入任何统计
			{Model: gorm.Model{ID: 112, CreatedAt: day0, DeletedAt: deletedAt}, AgentID: 1, ProviderID: 1, ModelName: "gpt-4o", AgentName: "架构巡检助手v2", Status: "running", TotalTokens: 5000, DurationMs: 1000, DeptID: 10, CreatedBy: 1},
		},
		spans: []entity.AgentRunSpan{
			{Model: gorm.Model{ID: 1, CreatedAt: day0}, RunID: 101, SpanType: "guardrail"},
			{Model: gorm.Model{ID: 2, CreatedAt: day0}, RunID: 101, SpanType: "llm"},
			{Model: gorm.Model{ID: 3, CreatedAt: day0}, RunID: 101, SpanType: "tool"},
			{Model: gorm.Model{ID: 4, CreatedAt: day6Boundary}, RunID: 102, SpanType: "tool"},
			{Model: gorm.Model{ID: 5, CreatedAt: day0}, RunID: 106, SpanType: "llm"},
			{Model: gorm.Model{ID: 6, CreatedAt: day0}, RunID: 106, SpanType: "tool"},
			// 8 天前的旧 Span：排除
			{Model: gorm.Model{ID: 7, CreatedAt: day8Outside}, RunID: 111, SpanType: "tool"},
			// 挂载在已软删除 Run (112) 下的孤儿 Span：排除
			{Model: gorm.Model{ID: 8, CreatedAt: day0}, RunID: 112, SpanType: "tool"},
			// 自身已软删除的 Span：排除
			{Model: gorm.Model{ID: 9, CreatedAt: day0, DeletedAt: deletedAt}, RunID: 101, SpanType: "tool"},
		},
		approvals: []entity.AgentApproval{
			// 有效未过期待审批（部门 10）
			{Model: gorm.Model{ID: 1, CreatedAt: day0}, RunID: 103, AgentID: 1, Status: "pending", ExpiresAt: now.Add(5 * time.Minute), DeptID: 10, CreatedBy: 1},
			// 有效未过期待审批（部门 20）
			{Model: gorm.Model{ID: 2, CreatedAt: day0}, RunID: 108, AgentID: 4, Status: "pending", ExpiresAt: now.Add(8 * time.Minute), DeptID: 20, CreatedBy: 2},
			// 已超时但仍为 pending 状态的陈旧审批：应排除
			{Model: gorm.Model{ID: 3, CreatedAt: day2}, RunID: 105, AgentID: 2, Status: "pending", ExpiresAt: now.Add(-time.Minute), DeptID: 10, CreatedBy: 1},
			// 已裁决审批：应排除
			{Model: gorm.Model{ID: 4, CreatedAt: day0}, RunID: 101, AgentID: 1, Status: "approved", ExpiresAt: now.Add(5 * time.Minute), DeptID: 10, CreatedBy: 1},
		},
		evalDatasets: []entity.AgentEvalDataset{
			{Model: gorm.Model{ID: 1, CreatedAt: day2}, Name: "基础巡检集", AgentID: 1, DeptID: 10, CreatedBy: 1},
			{Model: gorm.Model{ID: 2, CreatedAt: day2}, Name: "部门20集", AgentID: 3, DeptID: 20, CreatedBy: 2},
		},
		evalRuns: []entity.AgentEvalRun{
			{Model: gorm.Model{ID: 10, CreatedAt: day2}, DatasetID: 1, AgentID: 1, Status: "completed", PassRate: 0.75, DeptID: 10, CreatedBy: 1},
			{Model: gorm.Model{ID: 11, CreatedAt: day0}, DatasetID: 2, AgentID: 3, Status: "completed", PassRate: 0.9, DeptID: 20, CreatedBy: 2},
		},
	}

	db := openMemDashboardDB(t, store)
	svc := NewDashboardService(db)
	svc.nowFunc = func() time.Time { return now }

	adminScope := &datascope.Scope{
		UserID:       1,
		DeptID:       10,
		IsSuperAdmin: true,
		AllData:      true,
		DataScope:    datascope.ScopeAll,
	}

	got, err := svc.GetSummary(adminScope)
	if err != nil {
		t.Fatalf("GetSummary failed: %v", err)
	}

	// 核对全局汇总断言：
	// AgentTotal = 5 (ID 1~5), ProviderTotal = 2 (ID 1~2)
	// 近 7 天有效 Run: 101~110 共 10 条
	// RunningCount: 103(running) + 108(waiting_approval) = 2
	// CompletedCount7d: 101, 102, 104, 109, 110 = 5
	// FailedCount7d: 105, 106 = 2
	// TotalTokens7d: 800 + 900 + 1200 + 150 + 400 + 100 = 3550
	// 已结束近 7 天会话共 8 条 (101,102,104,105,106,107,109,110)，总耗时 = 1000+1400+600+400+800+200+900+300 = 5600 => 均值 700ms
	// SpanTotal7d = 6 (ID 1~6)，ToolSpanCount7d = 3 (ID 3,4,6)
	// PendingApprovals = 2 (ID 1,2)
	wantTop := []dto.AgentDashboardTopItem{
		{AgentID: 1, AgentName: "架构巡检助手v2", RunCount: 3, FailedCount: 0, TotalTokens: 800, AvgDurationMs: 1200},
		{AgentID: 3, AgentName: "日志排障助手", RunCount: 2, FailedCount: 1, TotalTokens: 1200, AvgDurationMs: 500},
		{AgentID: 2, AgentName: "SQL审计专家", RunCount: 2, FailedCount: 1, TotalTokens: 900, AvgDurationMs: 500},
		{AgentID: 6, AgentName: "历史快照智能体", RunCount: 1, FailedCount: 0, TotalTokens: 400, AvgDurationMs: 900},
		{AgentID: 4, AgentName: "工单分派器", RunCount: 1, FailedCount: 0, TotalTokens: 150, AvgDurationMs: 0},
	}
	if got.AgentTotal != 5 || got.ProviderTotal != 2 || got.RunTotal7d != 10 || got.RunningCount != 2 ||
		got.CompletedCount7d != 5 || got.FailedCount7d != 2 || got.TotalTokens7d != 3550 ||
		got.AvgDurationMs7d != 700 || got.SpanTotal7d != 6 || got.ToolSpanCount7d != 3 ||
		got.PendingApprovals != 2 || !reflect.DeepEqual(got.TopAgents, wantTop) {
		t.Fatalf("Summary core aggregate mismatch:\n got: %+v", got)
	}
	if len(got.DailyTrends) != 7 || len(got.HourlyHeartbeats) != 24 {
		t.Fatalf("expected 7 dailyTrends & 24 hourlyHeartbeats, got %d / %d", len(got.DailyTrends), len(got.HourlyHeartbeats))
	}
	if got.DailyTrends[6].Date != "12-04" || got.DailyTrends[6].Completed != 1 || got.DailyTrends[6].Failed != 1 || got.DailyTrends[6].ToolSpans != 2 || got.DailyTrends[6].Tokens != 1150 {
		t.Fatalf("unexpected today DailyTrends[6]: %+v", got.DailyTrends[6])
	}
	if len(got.ProviderMetrics) != 2 || got.ProviderMetrics[0].ProviderID != 1 || got.ProviderMetrics[0].RunCount != 7 || got.ProviderMetrics[0].TotalTokens != 2200 {
		t.Fatalf("unexpected ProviderMetrics: %+v", got.ProviderMetrics)
	}
	if len(got.RecentRuns) != 8 || got.RecentRuns[0].ID != 111 {
		t.Fatalf("unexpected RecentRuns: len=%d first=%+v", len(got.RecentRuns), got.RecentRuns)
	}
	if got.EvalSummary.DatasetTotal != 2 || !got.EvalSummary.HasCompletedEval || got.EvalSummary.LatestPassRate != 0.9 {
		t.Fatalf("unexpected EvalSummary: %+v", got.EvalSummary)
	}

	// 验证 TopItem 的 JSON 字段名契约
	itemRaw, err := json.Marshal(got.TopAgents[0])
	if err != nil {
		t.Fatalf("json.Marshal top item failed: %v", err)
	}
	var itemMap map[string]any
	_ = json.Unmarshal(itemRaw, &itemMap)
	wantItemKeys := []string{"agentId", "agentName", "avgDurationMs", "failedCount", "runCount", "totalTokens"}
	gotItemKeys := make([]string, 0, len(itemMap))
	for k := range itemMap {
		gotItemKeys = append(gotItemKeys, k)
	}
	sort.Strings(gotItemKeys)
	if !slices.Equal(gotItemKeys, wantItemKeys) {
		t.Fatalf("TopItem JSON keys mismatch: got %v, want %v", gotItemKeys, wantItemKeys)
	}

	// 验证 DataScope 行级隔离：仅部门 20 数据权限（普通部门主管）
	dept20Scope := &datascope.Scope{
		UserID:    2,
		DeptID:    20,
		DeptIDs:   []uint{20},
		DataScope: datascope.ScopeDept,
	}
	deptGot, err := svc.GetSummary(dept20Scope)
	if err != nil {
		t.Fatalf("GetSummary for dept 20 failed: %v", err)
	}
	wantDeptTop := []dto.AgentDashboardTopItem{
		{AgentID: 3, AgentName: "日志排障助手", RunCount: 2, FailedCount: 1, TotalTokens: 1200, AvgDurationMs: 500},
		{AgentID: 4, AgentName: "工单分派器", RunCount: 1, FailedCount: 0, TotalTokens: 150, AvgDurationMs: 0},
	}
	if deptGot.AgentTotal != 2 || deptGot.ProviderTotal != 1 || deptGot.RunTotal7d != 3 || deptGot.RunningCount != 1 ||
		deptGot.CompletedCount7d != 0 || deptGot.FailedCount7d != 1 || deptGot.TotalTokens7d != 1350 ||
		deptGot.AvgDurationMs7d != 500 || deptGot.SpanTotal7d != 2 || deptGot.ToolSpanCount7d != 1 ||
		deptGot.PendingApprovals != 1 || !reflect.DeepEqual(deptGot.TopAgents, wantDeptTop) {
		t.Fatalf("Dept 20 DataScope summary mismatch:\n got: %+v", deptGot)
	}
	if len(deptGot.ProviderMetrics) != 1 || deptGot.ProviderMetrics[0].ProviderID != 2 || deptGot.EvalSummary.DatasetTotal != 1 {
		t.Fatalf("Dept 20 ProviderMetrics/EvalSummary mismatch: %+v / %+v", deptGot.ProviderMetrics, deptGot.EvalSummary)
	}

	// 验证 DataScope 行级隔离：仅本人数据权限（ScopeSelf: UserID = 2）
	selfScope := &datascope.Scope{
		UserID:      2,
		DeptID:      99,
		IncludeSelf: true,
		DataScope:   datascope.ScopeSelf,
	}
	selfGot, err := svc.GetSummary(selfScope)
	if err != nil {
		t.Fatalf("GetSummary for ScopeSelf failed: %v", err)
	}
	if !reflect.DeepEqual(selfGot, deptGot) {
		t.Fatalf("ScopeSelf summary mismatch:\n got: %+v\nwant: %+v", selfGot, deptGot)
	}
}

func TestDashboardService_AgentNameLookupFailureFallsBackToSnapshotAndLogsWarn(t *testing.T) {
	loc := time.FixedZone("CST", 8*3600)
	now := time.Date(2026, 12, 4, 15, 30, 0, 0, loc)

	var logBuf bytes.Buffer
	prevLogger := slog.Default()
	slog.SetDefault(slog.New(slog.NewTextHandler(&logBuf, &slog.HandlerOptions{Level: slog.LevelDebug})))
	t.Cleanup(func() { slog.SetDefault(prevLogger) })

	store := &memDashboardStore{
		failAgentNameLookup: true,
		agents: []entity.AgentDefinition{
			{Model: gorm.Model{ID: 1, CreatedAt: now.Add(-2 * time.Hour)}, Name: "最新智能体名称", Code: "arch", DeptID: 10, CreatedBy: 1},
		},
		runs: []entity.AgentRun{
			{
				Model:      gorm.Model{ID: 101, CreatedAt: now.Add(-1 * time.Hour)},
				AgentID:    1,
				AgentName:  "历史快照名称",
				Status:     "completed",
				DurationMs: 500,
				DeptID:     10,
				CreatedBy:  1,
			},
		},
	}
	db := openMemDashboardDB(t, store)

	svc := NewDashboardService(db)
	svc.nowFunc = func() time.Time { return now }

	adminScope := &datascope.Scope{
		UserID:       1,
		DeptID:       1,
		IsSuperAdmin: true,
		AllData:      true,
		DataScope:    datascope.ScopeAll,
	}

	got, err := svc.GetSummary(adminScope)
	if err != nil {
		t.Fatalf("expected graceful degradation without error, got: %v", err)
	}
	if len(got.TopAgents) != 1 || got.TopAgents[0].AgentName != "历史快照名称" {
		t.Fatalf("expected fallback to snapshot name, got: %+v", got.TopAgents)
	}

	logged := logBuf.String()
	if !strings.Contains(logged, "level=WARN") || !strings.Contains(logged, "simulated agent_definitions lookup failure") {
		t.Fatalf("expected slog.Warn on secondary lookup failure, got: %s", logged)
	}
}

func assertZeroSummary(t *testing.T, got *dto.AgentDashboardSummaryRes, now time.Time) {
	t.Helper()
	if got == nil {
		t.Fatal("expected non-nil summary")
	}
	if got.TopAgents == nil || len(got.TopAgents) != 0 {
		t.Fatalf("expected non-nil empty TopAgents slice, got %#v", got.TopAgents)
	}
	if got.ProviderMetrics == nil || len(got.ProviderMetrics) != 0 {
		t.Fatalf("expected non-nil empty ProviderMetrics slice, got %#v", got.ProviderMetrics)
	}
	if got.RecentRuns == nil || len(got.RecentRuns) != 0 {
		t.Fatalf("expected non-nil empty RecentRuns slice, got %#v", got.RecentRuns)
	}
	if len(got.DailyTrends) != dashboardWindowDays {
		t.Fatalf("expected %d zero dailyTrends, got %d", dashboardWindowDays, len(got.DailyTrends))
	}
	if len(got.HourlyHeartbeats) != dashboardHeartbeatHrs {
		t.Fatalf("expected %d zero hourlyHeartbeats, got %d", dashboardHeartbeatHrs, len(got.HourlyHeartbeats))
	}
	if got.AgentTotal != 0 || got.ProviderTotal != 0 || got.RunTotal7d != 0 || got.TotalTokens7d != 0 {
		t.Fatalf("expected all-zero counters, got %+v", got)
	}
	_ = now
}

// ============================================================================
// 内存 SQL Driver：在不引入外部测试依赖的前提下驱动真实 GORM PostgreSQL SQL 构建、参数绑定与聚合扫描
// ============================================================================

type memDashboardStore struct {
	failAgentNameLookup bool
	agents              []entity.AgentDefinition
	providers           []entity.AgentProvider
	runs                []entity.AgentRun
	spans               []entity.AgentRunSpan
	approvals           []entity.AgentApproval
	evalDatasets        []entity.AgentEvalDataset
	evalRuns            []entity.AgentEvalRun
}

var (
	memDriverOnce sync.Once
	memStoresMu   sync.RWMutex
	memStores     = map[string]*memDashboardStore{}
	memStoreSeq   int
)

func openMemDashboardDB(t *testing.T, store *memDashboardStore) *gorm.DB {
	t.Helper()
	memDriverOnce.Do(func() {
		sql.Register("zev_agent_dashboard_mem", &memSQLDriver{})
	})
	memStoresMu.Lock()
	memStoreSeq++
	dsn := fmt.Sprintf("store_%d", memStoreSeq)
	memStores[dsn] = store
	memStoresMu.Unlock()
	t.Cleanup(func() {
		memStoresMu.Lock()
		delete(memStores, dsn)
		memStoresMu.Unlock()
	})

	sqlDB, err := sql.Open("zev_agent_dashboard_mem", dsn)
	if err != nil {
		t.Fatalf("sql.Open mem driver failed: %v", err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })

	gdb, err := gorm.Open(postgres.New(postgres.Config{
		Conn:                 sqlDB,
		PreferSimpleProtocol: true,
	}), &gorm.Config{})
	if err != nil {
		t.Fatalf("gorm.Open with postgres dialector failed: %v", err)
	}
	return gdb
}

type memSQLDriver struct{}

func (d *memSQLDriver) Open(name string) (driver.Conn, error) {
	memStoresMu.RLock()
	store, ok := memStores[name]
	memStoresMu.RUnlock()
	if !ok {
		return nil, fmt.Errorf("unknown mem store %q", name)
	}
	return &memSQLConn{store: store}, nil
}

type memSQLConn struct {
	store *memDashboardStore
}

func (c *memSQLConn) Prepare(query string) (driver.Stmt, error) {
	return nil, errors.New("prepare not used with PreferSimpleProtocol")
}
func (c *memSQLConn) Close() error              { return nil }
func (c *memSQLConn) Begin() (driver.Tx, error) { return nil, errors.New("read-only test driver") }

func (c *memSQLConn) ExecContext(_ context.Context, query string, _ []driver.NamedValue) (driver.Result, error) {
	return nil, fmt.Errorf("dashboard summary must be strictly read-only, unexpected write SQL: %s", query)
}

func (c *memSQLConn) QueryContext(_ context.Context, query string, args []driver.NamedValue) (driver.Rows, error) {
	q := strings.ToLower(query)

	// 强校验软删除过滤始终生效
	if !strings.Contains(q, "deleted_at") {
		return nil, fmt.Errorf("missing soft-delete filter in query: %s", query)
	}

	// 1 = 0 默认拒绝短路
	denyAll := strings.Contains(q, "1 = 0")

	switch {
	case strings.Contains(q, `from "agent_definitions"`) && strings.Contains(q, "count(*)"):
		var n int64
		if !denyAll {
			for _, a := range c.store.agents {
				if !a.DeletedAt.Valid && matchScopeSQL(q, args, "", a.DeptID, a.CreatedBy) {
					n++
				}
			}
		}
		return newMemRows([]string{"count"}, [][]driver.Value{{n}}), nil

	case strings.Contains(q, `from "agent_definitions"`) && strings.Contains(q, "select id, name"):
		if c.store.failAgentNameLookup {
			return nil, errors.New("simulated agent_definitions lookup failure")
		}
		var rows [][]driver.Value
		if !denyAll {
			idSet := extractUintArgs(q, `id\s+in\s*\(([^)]+)\)`, args)
			for _, a := range c.store.agents {
				if a.DeletedAt.Valid || !matchScopeSQL(q, args, "", a.DeptID, a.CreatedBy) {
					continue
				}
				if _, ok := idSet[a.ID]; ok {
					rows = append(rows, []driver.Value{int64(a.ID), a.Name})
				}
			}
		}
		return newMemRows([]string{"id", "name"}, rows), nil

	case strings.Contains(q, `from "agent_providers"`) && strings.Contains(q, "count(*)"):
		var n int64
		if !denyAll {
			for _, p := range c.store.providers {
				if !p.DeletedAt.Valid && matchScopeSQL(q, args, "", p.DeptID, p.CreatedBy) {
					n++
				}
			}
		}
		return newMemRows([]string{"count"}, [][]driver.Value{{n}}), nil

	case strings.Contains(q, `from "agent_providers"`) && strings.Contains(q, "provider_type"):
		var rows [][]driver.Value
		if !denyAll {
			var list []entity.AgentProvider
			for _, p := range c.store.providers {
				if !p.DeletedAt.Valid && matchScopeSQL(q, args, "", p.DeptID, p.CreatedBy) {
					list = append(list, p)
				}
			}
			sort.Slice(list, func(i, j int) bool {
				if list[i].Status != list[j].Status {
					return list[i].Status < list[j].Status
				}
				return list[i].ID < list[j].ID
			})
			for _, p := range list {
				rows = append(rows, []driver.Value{int64(p.ID), p.Name, p.ProviderType, int64(p.Status)})
			}
		}
		return newMemRows([]string{"id", "name", "provider_type", "status"}, rows), nil

	case strings.Contains(q, `from "agent_eval_datasets"`) && strings.Contains(q, "count(*)"):
		var n int64
		if !denyAll {
			for _, d := range c.store.evalDatasets {
				if !d.DeletedAt.Valid && matchScopeSQL(q, args, "", d.DeptID, d.CreatedBy) {
					n++
				}
			}
		}
		return newMemRows([]string{"count"}, [][]driver.Value{{n}}), nil

	case strings.Contains(q, `from "agent_eval_runs"`):
		var rows [][]driver.Value
		if !denyAll {
			var latest *entity.AgentEvalRun
			for i := range c.store.evalRuns {
				er := &c.store.evalRuns[i]
				if er.DeletedAt.Valid || er.Status != "completed" || !matchScopeSQL(q, args, "", er.DeptID, er.CreatedBy) {
					continue
				}
				if latest == nil || er.ID > latest.ID {
					latest = er
				}
			}
			if latest != nil {
				rows = append(rows, []driver.Value{latest.PassRate})
			}
		}
		return newMemRows([]string{"pass_rate"}, rows), nil

	case strings.Contains(q, `from "agent_approvals"`) && strings.Contains(q, "count(*)"):
		var n int64
		if !denyAll {
			nowArg, zeroArg, err := extractApprovalTimeArgs(q, args)
			if err != nil {
				return nil, err
			}
			for _, ap := range c.store.approvals {
				if ap.DeletedAt.Valid || !matchScopeSQL(q, args, "", ap.DeptID, ap.CreatedBy) {
					continue
				}
				if ap.Status == "pending" && (ap.ExpiresAt.After(nowArg) || ap.ExpiresAt.Equal(zeroArg)) {
					n++
				}
			}
		}
		return newMemRows([]string{"count"}, [][]driver.Value{{n}}), nil

	case strings.Contains(q, `from "agent_run_spans"`) && strings.Contains(q, "span_total"):
		if !strings.Contains(q, "join agent_runs") {
			return nil, fmt.Errorf("agent_run_spans query must JOIN agent_runs for DataScope isolation: %s", query)
		}
		if (strings.Contains(q, "dept_id") && !strings.Contains(q, "agent_runs.dept_id")) ||
			(strings.Contains(q, "created_by") && !strings.Contains(q, "agent_runs.created_by")) {
			return nil, fmt.Errorf("agent_run_spans has no dept_id/created_by; DataScope must use TableAlias agent_runs: %s", query)
		}
		var spanTotal, toolCount int64
		if !denyAll {
			since, err := extractSingleTimeArg(q, `agent_run_spans\.created_at\s*>=\s*\$(\d+)`, args)
			if err != nil {
				return nil, err
			}
			runMap := make(map[uint]entity.AgentRun, len(c.store.runs))
			for _, r := range c.store.runs {
				if !r.DeletedAt.Valid && matchScopeSQL(q, args, "agent_runs.", r.DeptID, r.CreatedBy) {
					runMap[r.ID] = r
				}
			}
			for _, sp := range c.store.spans {
				if sp.DeletedAt.Valid || sp.CreatedAt.Before(since) {
					continue
				}
				if _, ok := runMap[sp.RunID]; !ok {
					continue
				}
				spanTotal++
				if sp.SpanType == "tool" {
					toolCount++
				}
			}
		}
		return newMemRows([]string{"span_total", "tool_span_count"}, [][]driver.Value{{spanTotal, toolCount}}), nil

	case strings.Contains(q, `from "agent_run_spans"`):
		var rows [][]driver.Value
		if !denyAll {
			since, err := extractSingleTimeArg(q, `agent_run_spans\.created_at\s*>=\s*\$(\d+)`, args)
			if err != nil {
				return nil, err
			}
			runMap := make(map[uint]entity.AgentRun, len(c.store.runs))
			for _, r := range c.store.runs {
				if !r.DeletedAt.Valid && matchScopeSQL(q, args, "agent_runs.", r.DeptID, r.CreatedBy) {
					runMap[r.ID] = r
				}
			}
			for _, sp := range c.store.spans {
				if sp.DeletedAt.Valid || sp.CreatedAt.Before(since) || sp.SpanType != "tool" {
					continue
				}
				if _, ok := runMap[sp.RunID]; !ok {
					continue
				}
				rows = append(rows, []driver.Value{sp.CreatedAt})
			}
		}
		return newMemRows([]string{"created_at"}, rows), nil

	case strings.Contains(q, `from "agent_runs"`) && strings.Contains(q, "status in"):
		var n int64
		if !denyAll {
			statuses := extractStringArgs(q, `status\s+in\s*\(([^)]+)\)`, args)
			for _, r := range c.store.runs {
				if r.DeletedAt.Valid || !matchScopeSQL(q, args, "", r.DeptID, r.CreatedBy) {
					continue
				}
				if _, ok := statuses[r.Status]; ok {
					n++
				}
			}
		}
		return newMemRows([]string{"count"}, [][]driver.Value{{n}}), nil

	case strings.Contains(q, `from "agent_runs"`) && strings.Contains(q, "group by"):
		var rows [][]driver.Value
		if !denyAll {
			since, err := extractSingleTimeArg(q, `created_at\s*>=\s*\$(\d+)`, args)
			if err != nil {
				return nil, err
			}
			type acc struct {
				agentID          int64
				snapshotName     string
				runCount         int64
				failedCount      int64
				totalTokens      int64
				finishedCount    int64
				finishedDuration int64
			}
			byAgent := map[uint]*acc{}
			for _, r := range c.store.runs {
				if r.DeletedAt.Valid || r.AgentID == 0 || r.CreatedAt.Before(since) || !matchScopeSQL(q, args, "", r.DeptID, r.CreatedBy) {
					continue
				}
				item, ok := byAgent[r.AgentID]
				if !ok {
					item = &acc{agentID: int64(r.AgentID)}
					byAgent[r.AgentID] = item
				}
				if r.AgentName > item.snapshotName {
					item.snapshotName = r.AgentName
				}
				item.runCount++
				if r.Status == "failed" {
					item.failedCount++
				}
				item.totalTokens += int64(r.TotalTokens)
				if r.Status != "running" && r.Status != "waiting_approval" {
					item.finishedCount++
					item.finishedDuration += r.DurationMs
				}
			}
			list := make([]*acc, 0, len(byAgent))
			for _, v := range byAgent {
				list = append(list, v)
			}
			sort.Slice(list, func(i, j int) bool {
				if list[i].runCount != list[j].runCount {
					return list[i].runCount > list[j].runCount
				}
				if list[i].totalTokens != list[j].totalTokens {
					return list[i].totalTokens > list[j].totalTokens
				}
				return list[i].agentID < list[j].agentID
			})
			if len(list) > dashboardTopLimit {
				list = list[:dashboardTopLimit]
			}
			for _, item := range list {
				rows = append(rows, []driver.Value{
					item.agentID,
					item.snapshotName,
					item.runCount,
					item.failedCount,
					item.totalTokens,
					item.finishedCount,
					item.finishedDuration,
				})
			}
		}
		return newMemRows([]string{
			"agent_id", "snapshot_name", "run_count", "failed_count", "total_tokens", "finished_count", "finished_duration",
		}, rows), nil

	case strings.Contains(q, `from "agent_runs"`) && strings.Contains(q, "run_total"):
		var runTotal, completed, failed, tokens, finCount, finDur int64
		if !denyAll {
			since, err := extractSingleTimeArg(q, `created_at\s*>=\s*\$(\d+)`, args)
			if err != nil {
				return nil, err
			}
			for _, r := range c.store.runs {
				if r.DeletedAt.Valid || r.CreatedAt.Before(since) || !matchScopeSQL(q, args, "", r.DeptID, r.CreatedBy) {
					continue
				}
				runTotal++
				if r.Status == "completed" {
					completed++
				}
				if r.Status == "failed" {
					failed++
				}
				tokens += int64(r.TotalTokens)
				if r.Status != "running" && r.Status != "waiting_approval" {
					finCount++
					finDur += r.DurationMs
				}
			}
		}
		return newMemRows([]string{
			"run_total", "completed_count", "failed_count", "total_tokens", "finished_count", "finished_duration",
		}, [][]driver.Value{{runTotal, completed, failed, tokens, finCount, finDur}}), nil

	case strings.Contains(q, `from "agent_runs"`) && strings.Contains(q, "input_summary"):
		var rows [][]driver.Value
		if !denyAll {
			var list []entity.AgentRun
			for _, r := range c.store.runs {
				if !r.DeletedAt.Valid && matchScopeSQL(q, args, "", r.DeptID, r.CreatedBy) {
					list = append(list, r)
				}
			}
			sort.Slice(list, func(i, j int) bool { return list[i].ID > list[j].ID })
			if len(list) > dashboardRecentLimit {
				list = list[:dashboardRecentLimit]
			}
			for _, r := range list {
				rows = append(rows, []driver.Value{
					int64(r.ID), int64(r.AgentID), r.AgentName, r.ModelName, r.Status,
					int64(r.StepCount), int64(r.TotalTokens), r.DurationMs, r.InputSummary, r.CreatedAt,
				})
			}
		}
		return newMemRows([]string{
			"id", "agent_id", "agent_name", "model", "status", "step_count", "total_tokens", "duration_ms", "input_summary", "created_at",
		}, rows), nil

	case strings.Contains(q, `from "agent_runs"`) && strings.Contains(q, "provider_id"):
		var rows [][]driver.Value
		if !denyAll {
			since, err := extractSingleTimeArg(q, `created_at\s*>=\s*\$(\d+)`, args)
			if err != nil {
				return nil, err
			}
			for _, r := range c.store.runs {
				if r.DeletedAt.Valid || r.CreatedAt.Before(since) || !matchScopeSQL(q, args, "", r.DeptID, r.CreatedBy) {
					continue
				}
				rows = append(rows, []driver.Value{
					int64(r.ID), int64(r.ProviderID), r.Status, int64(r.TotalTokens), r.DurationMs, r.CreatedAt,
				})
			}
		}
		return newMemRows([]string{
			"id", "provider_id", "status", "total_tokens", "duration_ms", "created_at",
		}, rows), nil
	}

	return nil, fmt.Errorf("unhandled SQL query in mem driver: %s", query)
}

func matchScopeSQL(q string, args []driver.NamedValue, prefix string, deptID, createdBy uint) bool {
	deptCol := regexp.QuoteMeta(prefix + "dept_id")
	userCol := regexp.QuoteMeta(prefix + "created_by")

	hasDept := strings.Contains(q, prefix+"dept_id in")
	hasUser := strings.Contains(q, prefix+"created_by =")
	if !hasDept && !hasUser {
		return true
	}

	deptOK := false
	if hasDept {
		depts := extractUintArgs(q, deptCol+`\s+in\s*\(([^)]+)\)`, args)
		_, deptOK = depts[deptID]
	}
	userOK := false
	if hasUser {
		users := extractUintArgs(q, userCol+`\s*=\s*(\$\d+)`, args)
		_, userOK = users[createdBy]
	}
	return deptOK || userOK
}

var placeholderRe = regexp.MustCompile(`\$(\d+)`)

func argByIndex(args []driver.NamedValue, idx int) (any, bool) {
	for _, a := range args {
		if a.Ordinal == idx {
			return a.Value, true
		}
	}
	if idx >= 1 && idx <= len(args) {
		return args[idx-1].Value, true
	}
	return nil, false
}

func extractUintArgs(q, pattern string, args []driver.NamedValue) map[uint]struct{} {
	out := map[uint]struct{}{}
	re := regexp.MustCompile(pattern)
	m := re.FindStringSubmatch(q)
	if len(m) < 2 {
		return out
	}
	for _, pm := range placeholderRe.FindAllStringSubmatch(m[1], -1) {
		idx, _ := strconv.Atoi(pm[1])
		if val, ok := argByIndex(args, idx); ok {
			switch v := val.(type) {
			case int64:
				out[uint(v)] = struct{}{}
			case uint:
				out[v] = struct{}{}
			}
		}
	}
	return out
}

func extractStringArgs(q, pattern string, args []driver.NamedValue) map[string]struct{} {
	out := map[string]struct{}{}
	re := regexp.MustCompile(pattern)
	m := re.FindStringSubmatch(q)
	if len(m) < 2 {
		return out
	}
	for _, pm := range placeholderRe.FindAllStringSubmatch(m[1], -1) {
		idx, _ := strconv.Atoi(pm[1])
		if val, ok := argByIndex(args, idx); ok {
			if s, ok := val.(string); ok {
				out[s] = struct{}{}
			}
		}
	}
	return out
}

func extractSingleTimeArg(q, pattern string, args []driver.NamedValue) (time.Time, error) {
	re := regexp.MustCompile(pattern)
	m := re.FindStringSubmatch(q)
	if len(m) < 2 {
		return time.Time{}, fmt.Errorf("missing time filter matching %s in SQL: %s", pattern, q)
	}
	idx, _ := strconv.Atoi(m[1])
	val, ok := argByIndex(args, idx)
	if !ok {
		return time.Time{}, fmt.Errorf("missing arg $%d in SQL: %s", idx, q)
	}
	tm, ok := val.(time.Time)
	if !ok {
		return time.Time{}, fmt.Errorf("arg $%d is %T, expected time.Time", idx, val)
	}
	return tm, nil
}

func extractApprovalTimeArgs(q string, args []driver.NamedValue) (time.Time, time.Time, error) {
	nowArg, err := extractSingleTimeArg(q, `expires_at\s*>\s*\$(\d+)`, args)
	if err != nil {
		return time.Time{}, time.Time{}, err
	}
	zeroArg, err := extractSingleTimeArg(q, `expires_at\s*=\s*\$(\d+)`, args)
	if err != nil {
		return time.Time{}, time.Time{}, err
	}
	return nowArg, zeroArg, nil
}

type memRows struct {
	cols []string
	data [][]driver.Value
	pos  int
}

func newMemRows(cols []string, data [][]driver.Value) *memRows {
	return &memRows{cols: cols, data: data}
}

func (r *memRows) Columns() []string { return r.cols }
func (r *memRows) Close() error      { return nil }
func (r *memRows) Next(dest []driver.Value) error {
	if r.pos >= len(r.data) {
		return io.EOF
	}
	copy(dest, r.data[r.pos])
	r.pos++
	return nil
}
