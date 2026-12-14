package controller

import (
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	agentrt "zev-go/modules/agent/engine/runtime"
	"zev-go/modules/agent/service"
	"zev-go/pkg/middleware"
	"zev-go/pkg/response"

	"github.com/gin-gonic/gin"
)

const telemetryPingInterval = 25 * time.Second

// DashboardController 提供 Agent 子系统仪表盘运行态势只读与实时 SSE 推流接口
type DashboardController struct {
	dashboardSvc *service.DashboardService
	telemetryHub *agentrt.TelemetryHub
}

func NewDashboardController(dashboardSvc *service.DashboardService, telemetryHub *agentrt.TelemetryHub) *DashboardController {
	return &DashboardController{
		dashboardSvc: dashboardSvc,
		telemetryHub: telemetryHub,
	}
}

// Summary 获取 Agent 子系统运行态势聚合摘要（近 7 天 + 当前实时态）
// @Summary 获取 Agent 子系统运行态势聚合摘要（近 7 天 + 当前实时态）
// @Description 聚合当前用户 DataScope 内的智能体与供应商规模、近 7 天运行与 Span 统计、日趋势、24h 心跳、供应商负载、近期轨迹与评测摘要
// @Tags 智能体中心-仪表盘
// @Produce json
// @Security Bearer
// @Success 200 {object} response.Response{data=dto.AgentDashboardSummaryRes} "成功"
// @Router /api/agent/dashboard/summary [get]
func (c *DashboardController) Summary(ctx *gin.Context) {
	data, err := c.dashboardSvc.GetSummary(middleware.GetDataScope(ctx))
	if err != nil {
		slog.Error("获取智能体运行态势失败", "err", err)
		response.FailMessage("获取智能体运行态势失败", ctx)
		return
	}
	response.SuccessData(data, ctx)
}

// Stream 订阅 3D 态势大屏实时遥测事件流 (SSE)
// @Summary 订阅智能体实时遥测事件流 (SSE)
// @Tags 智能体中心-仪表盘
// @Produce text/event-stream
// @Security Bearer
// @Router /api/agent/dashboard/stream [get]
func (c *DashboardController) Stream(ctx *gin.Context) {
	flusher, ok := ctx.Writer.(http.Flusher)
	if !ok {
		response.FailMessage("当前响应器不支持流式推送", ctx)
		return
	}
	if c.telemetryHub == nil {
		response.FailMessage("实时遥测总线未初始化", ctx)
		return
	}

	ctx.Writer.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
	ctx.Writer.Header().Set("Cache-Control", "no-cache")
	ctx.Writer.Header().Set("Connection", "keep-alive")
	ctx.Writer.Header().Set("X-Accel-Buffering", "no")

	ch, cancel := c.telemetryHub.Subscribe(middleware.GetDataScope(ctx))
	defer cancel()

	_, _ = fmt.Fprint(ctx.Writer, ": connected\n\n")
	flusher.Flush()

	ticker := time.NewTicker(telemetryPingInterval)
	defer ticker.Stop()

	reqDone := ctx.Request.Context().Done()
	for {
		select {
		case <-reqDone:
			return
		case evt, open := <-ch:
			if !open {
				return
			}
			raw, err := json.Marshal(evt)
			if err != nil {
				continue
			}
			_, _ = fmt.Fprintf(ctx.Writer, "event: telemetry\ndata: %s\n\n", raw)
			flusher.Flush()
		case <-ticker.C:
			_, _ = fmt.Fprint(ctx.Writer, ": ping\n\n")
			flusher.Flush()
		}
	}
}
