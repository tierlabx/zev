package controller

import (
	"strconv"

	"zev-go/modules/storage/dto"
	"zev-go/modules/storage/service"
	"zev-go/pkg/middleware"
	"zev-go/pkg/response"

	"github.com/gin-gonic/gin"
)

type FolderController struct {
	folderSvc *service.FolderService
}

func NewFolderController(folderSvc *service.FolderService) *FolderController {
	return &FolderController{folderSvc: folderSvc}
}

// Tree 获取虚拟文件夹树
// @Summary 获取文件夹树
// @Tags 文件存储-文件夹
// @Produce json
// @Security Bearer
// @Success 200 {object} response.Response{data=[]dto.FolderNodeRes} "成功"
// @Router /api/storage/folder/tree [get]
func (c *FolderController) Tree(ctx *gin.Context) {
	tree, err := c.folderSvc.Tree(middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("获取文件夹树失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(tree, ctx)
}

// Create 新建虚拟文件夹
// @Summary 新建文件夹
// @Tags 文件存储-文件夹
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FolderCreateReq true "文件夹信息"
// @Success 200 {object} response.Response{data=dto.FolderNodeRes} "成功"
// @Router /api/storage/folder/create [post]
func (c *FolderController) Create(ctx *gin.Context) {
	var req dto.FolderCreateReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	res, err := c.folderSvc.Create(req, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// Update 重命名或修改文件夹排序
// @Summary 更新文件夹
// @Tags 文件存储-文件夹
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FolderUpdateReq true "文件夹信息"
// @Success 200 {object} response.Response{data=dto.FolderNodeRes} "成功"
// @Router /api/storage/folder/update [put]
func (c *FolderController) Update(ctx *gin.Context) {
	var req dto.FolderUpdateReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	res, err := c.folderSvc.Update(req, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// Move 移动文件夹位置
// @Summary 移动文件夹
// @Tags 文件存储-文件夹
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FolderMoveReq true "移动参数"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/folder/move [put]
func (c *FolderController) Move(ctx *gin.Context) {
	var req dto.FolderMoveReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	if err := c.folderSvc.Move(req, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// Delete 删除空文件夹
// @Summary 删除文件夹
// @Tags 文件存储-文件夹
// @Produce json
// @Security Bearer
// @Param id path int true "文件夹 ID"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/folder/delete/{id} [delete]
func (c *FolderController) Delete(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		response.FailMessage("无效的文件夹 ID", ctx)
		return
	}
	if err := c.folderSvc.Delete(uint(id), middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}
