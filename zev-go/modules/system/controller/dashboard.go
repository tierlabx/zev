package controller

import (
	"zev-go/modules/system/service"
	"zev-go/pkg/middleware"
	"zev-go/pkg/response"

	"github.com/gin-gonic/gin"
)

type DashboardController struct {
	dashboardService *service.DashboardService
}

func NewDashboardController(dashboardService *service.DashboardService) *DashboardController {
	return &DashboardController{
		dashboardService: dashboardService,
	}
}

// GetStats 获取系统基础设施健康与近 24h 心跳数据
// @Summary 获取系统健康与心跳数据
// @Description 获取主机 CPU/内存占用、数据库连通率与延迟以及近 24 小时服务心跳统计
// @Tags 系统管理-仪表盘
// @Produce json
// @Security Bearer
// @Success 200 {object} response.Response{data=dto.DashboardRes} "成功"
// @Router /api/system/dashboard/stats [get]
func (c *DashboardController) GetStats(ctx *gin.Context) {
	data, err := c.dashboardService.GetDashboardData(middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("获取仪表盘数据失败", ctx)
		return
	}
	response.SuccessData(data, ctx)
}
