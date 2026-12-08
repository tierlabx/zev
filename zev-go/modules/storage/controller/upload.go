package controller

import (
	"strconv"

	"zev-go/modules/storage/dto"
	"zev-go/modules/storage/service"
	"zev-go/pkg/middleware"
	"zev-go/pkg/response"

	"github.com/gin-gonic/gin"
)

type UploadController struct {
	uploadSvc     *service.UploadService
	publicBaseURL string
}

func NewUploadController(uploadSvc *service.UploadService, publicBaseURL string) *UploadController {
	return &UploadController{
		uploadSvc:     uploadSvc,
		publicBaseURL: publicBaseURL,
	}
}

// Init 初始化分片上传任务（支持秒传与断点续传恢复）
// @Summary 初始化分片上传
// @Tags 文件存储-分片上传
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.UploadInitReq true "初始化参数"
// @Success 200 {object} response.Response{data=dto.UploadInitRes} "成功"
// @Router /api/storage/upload/init [post]
func (c *UploadController) Init(ctx *gin.Context) {
	var req dto.UploadInitReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	res, err := c.uploadSvc.Init(ctx.Request.Context(), req, c.publicBaseURL, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// PartURLs 批量获取分片上传地址（S3 返回预签名 URL，Local 返回后端分片接口）
// @Summary 批量获取分片上传地址
// @Tags 文件存储-分片上传
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.UploadPartURLsReq true "分片号列表"
// @Success 200 {object} response.Response{data=dto.UploadPartURLsRes} "成功"
// @Router /api/storage/upload/part-urls [post]
func (c *UploadController) PartURLs(ctx *gin.Context) {
	var req dto.UploadPartURLsReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	res, err := c.uploadSvc.GetPartURLs(ctx.Request.Context(), req, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// UploadPart 接收 Local 驱动分片上传数据流
// @Summary 上传本地存储分片
// @Tags 文件存储-分片上传
// @Accept octet-stream
// @Produce json
// @Security Bearer
// @Param taskUuid path string true "任务 UUID"
// @Param partNumber path int true "分片序号(从1开始)"
// @Success 200 {object} response.Response{data=dto.UploadedPartInfo} "成功"
// @Router /api/storage/upload/part/{taskUuid}/{partNumber} [put]
func (c *UploadController) UploadPart(ctx *gin.Context) {
	taskUUID := ctx.Param("taskUuid")
	pn, err := strconv.ParseInt(ctx.Param("partNumber"), 10, 32)
	if err != nil || pn <= 0 {
		response.FailMessage("无效的分片号", ctx)
		return
	}
	res, err := c.uploadSvc.UploadLocalPart(
		ctx.Request.Context(),
		taskUUID,
		int32(pn),
		ctx.Request.Body,
		ctx.Request.ContentLength,
		middleware.GetDataScope(ctx),
	)
	if err != nil {
		response.FailMessage("分片上传失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// ReportPart 上报 S3 预签名直传分片完成情况（用于断点续传持久化）
// @Summary 上报已上传分片
// @Tags 文件存储-分片上传
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.UploadReportPartReq true "分片 ETag 信息"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/upload/report-part [post]
func (c *UploadController) ReportPart(ctx *gin.Context) {
	var req dto.UploadReportPartReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	if err := c.uploadSvc.ReportPart(req, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// Complete 合并全部分片并入库文件元数据
// @Summary 完成分片上传并合并
// @Tags 文件存储-分片上传
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.UploadCompleteReq true "合并参数"
// @Success 200 {object} response.Response{data=dto.FileRes} "成功"
// @Router /api/storage/upload/complete [post]
func (c *UploadController) Complete(ctx *gin.Context) {
	var req dto.UploadCompleteReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	res, err := c.uploadSvc.Complete(ctx.Request.Context(), req, c.publicBaseURL, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("合并分片失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// Abort 取消分片上传任务并清理临时分片
// @Summary 取消分片上传
// @Tags 文件存储-分片上传
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.UploadAbortReq true "任务 UUID"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/upload/abort [post]
func (c *UploadController) Abort(ctx *gin.Context) {
	var req dto.UploadAbortReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	if err := c.uploadSvc.Abort(ctx.Request.Context(), req, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}
