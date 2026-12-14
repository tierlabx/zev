package controller

import (
	"bytes"
	"context"
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"zev-go/modules/agent/dto"
	agentrt "zev-go/modules/agent/engine/runtime"
	"zev-go/modules/agent/service"
	"zev-go/pkg/datascope"
	"zev-go/pkg/response"

	"github.com/gin-gonic/gin"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func TestDashboardController_SummaryEmptyStateEnvelope(t *testing.T) {
	gin.SetMode(gin.TestMode)

	svc := service.NewDashboardService(nil)
	ctrl := NewDashboardController(svc, agentrt.NewTelemetryHub())

	r := gin.New()
	r.GET("/api/agent/dashboard/summary", ctrl.Summary)

	req := httptest.NewRequest(http.MethodGet, "/api/agent/dashboard/summary", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected HTTP 200, got %d (%s)", w.Code, w.Body.String())
	}

	body := w.Body.String()
	if !strings.Contains(body, `"topAgents":[]`) {
		t.Fatalf("expected topAgents serialized as [], got: %s", body)
	}

	var env struct {
		Code int                          `json:"code"`
		Msg  string                       `json:"msg"`
		Data dto.AgentDashboardSummaryRes `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &env); err != nil {
		t.Fatalf("unmarshal response failed: %v", err)
	}
	if env.Code != response.CodeSuccess {
		t.Fatalf("expected business code %d, got %d", response.CodeSuccess, env.Code)
	}
	if env.Data.TopAgents == nil || len(env.Data.TopAgents) != 0 {
		t.Fatalf("expected empty TopAgents slice, got %#v", env.Data.TopAgents)
	}
}

func TestDashboardController_SummaryErrorSanitizedAndLogged(t *testing.T) {
	gin.SetMode(gin.TestMode)

	var logBuf bytes.Buffer
	prevLogger := slog.Default()
	slog.SetDefault(slog.New(slog.NewTextHandler(&logBuf, &slog.HandlerOptions{Level: slog.LevelDebug})))
	t.Cleanup(func() { slog.SetDefault(prevLogger) })

	db := openErrDashboardDB(t)
	svc := service.NewDashboardService(db)
	ctrl := NewDashboardController(svc, agentrt.NewTelemetryHub())

	r := gin.New()
	r.GET("/api/agent/dashboard/summary", ctrl.Summary)

	req := httptest.NewRequest(http.MethodGet, "/api/agent/dashboard/summary", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected HTTP 200, got %d (%s)", w.Code, w.Body.String())
	}

	body := w.Body.String()
	if strings.Contains(body, "internal secret db error") {
		t.Fatalf("response must not leak raw internal error, got: %s", body)
	}

	var env struct {
		Code int    `json:"code"`
		Msg  string `json:"msg"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &env); err != nil {
		t.Fatalf("unmarshal response failed: %v", err)
	}
	if env.Code != response.CodeError {
		t.Fatalf("expected business code %d, got %d", response.CodeError, env.Code)
	}
	if env.Msg != "获取智能体运行态势失败" {
		t.Fatalf("expected sanitized msg %q, got %q", "获取智能体运行态势失败", env.Msg)
	}

	logged := logBuf.String()
	if !strings.Contains(logged, "level=ERROR") || !strings.Contains(logged, "internal secret db error") {
		t.Fatalf("expected slog.Error with err detail, got: %s", logged)
	}
}

func TestDashboardController_StreamTelemetrySSE(t *testing.T) {
	gin.SetMode(gin.TestMode)

	hub := agentrt.NewTelemetryHub()
	ctrl := NewDashboardController(service.NewDashboardService(nil), hub)

	r := gin.New()
	r.GET("/api/agent/dashboard/stream", func(c *gin.Context) {
		c.Set("dataScope", &datascope.Scope{UserID: 1, IsSuperAdmin: true, AllData: true, DataScope: datascope.ScopeAll})
		ctrl.Stream(c)
	})

	reqCtx, cancel := context.WithCancel(context.Background())
	req := httptest.NewRequest(http.MethodGet, "/api/agent/dashboard/stream", nil).WithContext(reqCtx)
	w := httptest.NewRecorder()

	done := make(chan struct{})
	go func() {
		defer close(done)
		r.ServeHTTP(w, req)
	}()

	time.Sleep(30 * time.Millisecond)
	hub.Publish(1, 1, agentrt.TelemetryEvent{
		EventType: "tool_call",
		RunID:     7,
		AgentName: "巡检助手",
		NodeID:    "tools",
		Channel:   "tool",
		Status:    "running",
		Summary:   "system_dashboard_overview",
	})
	time.Sleep(30 * time.Millisecond)
	cancel()
	<-done

	body := w.Body.String()
	if !strings.Contains(body, ": connected") || !strings.Contains(body, "event: telemetry") || !strings.Contains(body, `"nodeId":"tools"`) {
		t.Fatalf("unexpected SSE stream body: %s", body)
	}
}

var errDashboardDriverOnce sync.Once

func openErrDashboardDB(t *testing.T) *gorm.DB {
	t.Helper()
	errDashboardDriverOnce.Do(func() {
		sql.Register("zev_agent_dashboard_ctrl_err", &errDashboardDriver{})
	})
	sqlDB, err := sql.Open("zev_agent_dashboard_ctrl_err", "")
	if err != nil {
		t.Fatalf("sql.Open err driver failed: %v", err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })

	gdb, err := gorm.Open(postgres.New(postgres.Config{
		Conn:                 sqlDB,
		PreferSimpleProtocol: true,
	}), &gorm.Config{})
	if err != nil {
		t.Fatalf("gorm.Open err driver failed: %v", err)
	}
	return gdb
}

type errDashboardDriver struct{}

func (d *errDashboardDriver) Open(_ string) (driver.Conn, error) { return &errDashboardConn{}, nil }

type errDashboardConn struct{}

func (c *errDashboardConn) Prepare(_ string) (driver.Stmt, error) {
	return nil, errors.New("unused")
}
func (c *errDashboardConn) Close() error              { return nil }
func (c *errDashboardConn) Begin() (driver.Tx, error) { return nil, errors.New("unused") }
func (c *errDashboardConn) QueryContext(_ context.Context, _ string, _ []driver.NamedValue) (driver.Rows, error) {
	return nil, errors.New("internal secret db error: pq relation missing")
}
