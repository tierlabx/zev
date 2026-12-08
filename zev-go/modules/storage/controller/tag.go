package controller

import (
	"strconv"

	"zev-go/modules/storage/dto"
	"zev-go/modules/storage/service"
	"zev-go/pkg/middleware"
	"zev-go/pkg/response"

	"github.com/gin-gonic/gin"
)

type TagController struct {
	tagSvc *service.TagService
}

func NewTagController(tagSvc *service.TagService) *TagController {
	return &TagController{tagSvc: tagSvc}
}

// List 获取文件标签列表
// @Summary 获取标签列表
// @Tags 文件存储-标签
// @Produce json
// @Security Bearer
// @Success 200 {object} response.Response{data=[]dto.TagRes} "成功"
// @Router /api/storage/tag/list [get]
func (c *TagController) List(ctx *gin.Context) {
	list, err := c.tagSvc.List(middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("获取标签失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(list, ctx)
}

// Create 新增文件标签
// @Summary 新增标签
// @Tags 文件存储-标签
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.TagCreateReq true "标签信息"
// @Success 200 {object} response.Response{data=dto.TagRes} "成功"
// @Router /api/storage/tag/create [post]
func (c *TagController) Create(ctx *gin.Context) {
	var req dto.TagCreateReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	res, err := c.tagSvc.Create(req, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// Update 编辑文件标签
// @Summary 更新标签
// @Tags 文件存储-标签
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.TagUpdateReq true "标签信息"
// @Success 200 {object} response.Response{data=dto.TagRes} "成功"
// @Router /api/storage/tag/update [put]
func (c *TagController) Update(ctx *gin.Context) {
	var req dto.TagUpdateReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	res, err := c.tagSvc.Update(req, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// Delete 删除文件标签
// @Summary 删除标签
// @Tags 文件存储-标签
// @Produce json
// @Security Bearer
// @Param id path int true "标签 ID"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/tag/delete/{id} [delete]
func (c *TagController) Delete(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		response.FailMessage("无效的标签 ID", ctx)
		return
	}
	if err := c.tagSvc.Delete(uint(id), middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// BindFiles 批量给文件绑定或修改标签
// @Summary 批量绑定文件标签
// @Tags 文件存储-标签
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FileTagBindReq true "绑定参数"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/tag/bind [post]
func (c *TagController) BindFiles(ctx *gin.Context) {
	var req dto.FileTagBindReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	if err := c.tagSvc.BindFiles(req, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}
