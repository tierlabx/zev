package controller

import (
	"log/slog"

	"zev-go/modules/agent/service"
	"zev-go/pkg/middleware"
	"zev-go/pkg/response"

	"github.com/gin-gonic/gin"
)

// DashboardController 提供 Agent 子系统仪表盘运行态势只读接口
type DashboardController struct {
	dashboardSvc *service.DashboardService
}

func NewDashboardController(dashboardSvc *service.DashboardService) *DashboardController {
	return &DashboardController{dashboardSvc: dashboardSvc}
}

// Summary 获取 Agent 子系统运行态势聚合摘要（近 7 天 + 当前实时态）
// @Summary 获取 Agent 子系统运行态势聚合摘要（近 7 天 + 当前实时态）
// @Description 聚合当前用户 DataScope 内的智能体与供应商规模、近 7 天运行与 Span 统计、实时活跃会话、待审批事项及 Top 5 智能体排行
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
