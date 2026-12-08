package controller

import (
	"strconv"

	"zev-go/modules/storage/dto"
	"zev-go/modules/storage/service"
	"zev-go/pkg/middleware"
	"zev-go/pkg/response"

	"github.com/gin-gonic/gin"
)

type ConfigController struct {
	configSvc *service.ConfigService
}

func NewConfigController(configSvc *service.ConfigService) *ConfigController {
	return &ConfigController{configSvc: configSvc}
}

// List 获取对象存储配置分页列表
// @Summary 获取存储配置列表
// @Tags 文件存储-存储配置
// @Produce json
// @Security Bearer
// @Param page query int false "页码"
// @Param pageSize query int false "每页数量"
// @Param keyword query string false "关键词"
// @Param driver query string false "驱动类型(local/s3)"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/config/list [get]
func (c *ConfigController) List(ctx *gin.Context) {
	var req dto.ConfigListReq
	if err := ctx.ShouldBindQuery(&req); err != nil {
		response.FailMessage("查询参数错误: "+err.Error(), ctx)
		return
	}
	list, total, err := c.configSvc.List(req, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("获取存储配置失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(map[string]any{"list": list, "total": total}, ctx)
}

// Options 获取已启用的存储渠道下拉选项
// @Summary 获取可用存储渠道选项
// @Tags 文件存储-存储配置
// @Produce json
// @Security Bearer
// @Success 200 {object} response.Response{data=[]dto.ConfigOptionRes} "成功"
// @Router /api/storage/config/options [get]
func (c *ConfigController) Options(ctx *gin.Context) {
	list, err := c.configSvc.Options(middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("获取存储渠道选项失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(list, ctx)
}

// Get 获取单个存储配置详情
// @Summary 获取存储配置详情
// @Tags 文件存储-存储配置
// @Produce json
// @Security Bearer
// @Param id path int true "配置 ID"
// @Success 200 {object} response.Response{data=dto.ConfigRes} "成功"
// @Router /api/storage/config/get/{id} [get]
func (c *ConfigController) Get(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		response.FailMessage("无效的配置 ID", ctx)
		return
	}
	res, err := c.configSvc.Get(uint(id), middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("获取存储配置失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// Create 新增存储渠道配置
// @Summary 新增存储渠道配置
// @Tags 文件存储-存储配置
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.ConfigCreateReq true "存储配置"
// @Success 200 {object} response.Response{data=dto.ConfigRes} "成功"
// @Router /api/storage/config/create [post]
func (c *ConfigController) Create(ctx *gin.Context) {
	var req dto.ConfigCreateReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	res, err := c.configSvc.Create(req, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("创建存储配置失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// Update 更新存储渠道配置
// @Summary 更新存储渠道配置
// @Tags 文件存储-存储配置
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.ConfigUpdateReq true "存储配置"
// @Success 200 {object} response.Response{data=dto.ConfigRes} "成功"
// @Router /api/storage/config/update [put]
func (c *ConfigController) Update(ctx *gin.Context) {
	var req dto.ConfigUpdateReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	res, err := c.configSvc.Update(req, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("更新存储配置失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// Delete 删除存储渠道配置
// @Summary 删除存储渠道配置
// @Tags 文件存储-存储配置
// @Produce json
// @Security Bearer
// @Param id path int true "配置 ID"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/config/delete/{id} [delete]
func (c *ConfigController) Delete(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		response.FailMessage("无效的配置 ID", ctx)
		return
	}
	if err := c.configSvc.Delete(uint(id), middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// SetDefault 将指定存储渠道设为默认写入渠道
// @Summary 切换默认存储渠道
// @Tags 文件存储-存储配置
// @Produce json
// @Security Bearer
// @Param id path int true "配置 ID"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/config/default/{id} [post]
func (c *ConfigController) SetDefault(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		response.FailMessage("无效的配置 ID", ctx)
		return
	}
	if err := c.configSvc.SetDefault(uint(id), middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// Ping 测试存储渠道连通性与存储桶可用性
// @Summary 探活存储渠道连通性
// @Tags 文件存储-存储配置
// @Produce json
// @Security Bearer
// @Param id path int true "配置 ID"
// @Success 200 {object} response.Response{data=dto.ConfigPingRes} "成功"
// @Router /api/storage/config/ping/{id} [post]
func (c *ConfigController) Ping(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		response.FailMessage("无效的配置 ID", ctx)
		return
	}
	res, err := c.configSvc.Ping(ctx.Request.Context(), uint(id), middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// ConfigureCORS 为 S3 存储桶一键配置浏览器直传 CORS 规则
// @Summary 一键配置存储桶 CORS
// @Tags 文件存储-存储配置
// @Accept json
// @Produce json
// @Security Bearer
// @Param id path int true "配置 ID"
// @Param data body dto.ConfigCORSReq false "CORS 允许源"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/config/cors/{id} [post]
func (c *ConfigController) ConfigureCORS(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		response.FailMessage("无效的配置 ID", ctx)
		return
	}
	var req dto.ConfigCORSReq
	_ = ctx.ShouldBindJSON(&req)
	if err := c.configSvc.ConfigureCORS(ctx.Request.Context(), uint(id), req, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}
