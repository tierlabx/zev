package controller

import (
	"fmt"
	"net/http"
	"net/url"
	"strconv"

	"zev-go/modules/storage/dto"
	"zev-go/modules/storage/service"
	"zev-go/pkg/middleware"
	"zev-go/pkg/response"

	"github.com/gin-gonic/gin"
)

type FileController struct {
	fileSvc       *service.FileService
	publicBaseURL string
}

func NewFileController(fileSvc *service.FileService, publicBaseURL string) *FileController {
	return &FileController{
		fileSvc:       fileSvc,
		publicBaseURL: publicBaseURL,
	}
}

// List 分页查询文件列表（支持目录/分类/标签/回收站筛选）
// @Summary 获取文件列表
// @Tags 文件存储-文件中心
// @Produce json
// @Security Bearer
// @Param page query int false "页码"
// @Param pageSize query int false "每页数量"
// @Param folderId query int false "文件夹 ID"
// @Param keyword query string false "关键词"
// @Param category query string false "文件分类"
// @Param tagIds query string false "标签 ID 列表(逗号分隔)"
// @Param configId query int false "存储渠道 ID"
// @Param visibility query string false "可见性(private/public/dept)"
// @Param onlyTrashed query bool false "是否仅看回收站"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/file/list [get]
func (c *FileController) List(ctx *gin.Context) {
	var req dto.FileListReq
	if err := ctx.ShouldBindQuery(&req); err != nil {
		response.FailMessage("查询参数错误: "+err.Error(), ctx)
		return
	}
	list, total, err := c.fileSvc.List(ctx.Request.Context(), req, c.publicBaseURL, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("获取文件列表失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(map[string]any{"list": list, "total": total}, ctx)
}

// Get 获取文件详情
// @Summary 获取文件详情
// @Tags 文件存储-文件中心
// @Produce json
// @Security Bearer
// @Param id path int true "文件 ID"
// @Success 200 {object} response.Response{data=dto.FileRes} "成功"
// @Router /api/storage/file/get/{id} [get]
func (c *FileController) Get(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		response.FailMessage("无效的文件 ID", ctx)
		return
	}
	res, err := c.fileSvc.Get(ctx.Request.Context(), uint(id), c.publicBaseURL, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage("获取文件详情失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// CheckHash 校验文件 SHA-256 哈希实现秒传
// @Summary 哈希秒传检测
// @Tags 文件存储-文件中心
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FileCheckHashReq true "哈希与文件元信息"
// @Success 200 {object} response.Response{data=dto.FileCheckHashRes} "成功"
// @Router /api/storage/file/check-hash [post]
func (c *FileController) CheckHash(ctx *gin.Context) {
	var req dto.FileCheckHashReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	res, err := c.fileSvc.CheckHash(ctx.Request.Context(), req, c.publicBaseURL, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// Upload 表单直传单文件（适合中小文件及直接复用统一后端上传）
// @Summary 上传单个文件
// @Tags 文件存储-文件中心
// @Accept mpfd
// @Produce json
// @Security Bearer
// @Param file formData file true "文件内容"
// @Param folderId formData int false "文件夹 ID"
// @Param configId formData int false "指定存储渠道 ID"
// @Param visibility formData string false "可见性(private/public/dept)"
// @Param bizType formData string false "业务类型"
// @Param bizId formData string false "业务 ID"
// @Success 200 {object} response.Response{data=dto.FileRes} "成功"
// @Router /api/storage/file/upload [post]
func (c *FileController) Upload(ctx *gin.Context) {
	fh, err := ctx.FormFile("file")
	if err != nil {
		response.FailMessage("未检测到上传文件: "+err.Error(), ctx)
		return
	}
	src, err := fh.Open()
	if err != nil {
		response.FailMessage("打开上传文件失败: "+err.Error(), ctx)
		return
	}
	defer func() { _ = src.Close() }()

	folderID, _ := strconv.ParseUint(ctx.PostForm("folderId"), 10, 64)
	configID, _ := strconv.ParseUint(ctx.PostForm("configId"), 10, 64)
	visibility := ctx.PostForm("visibility")
	bizType := ctx.PostForm("bizType")
	bizID := ctx.PostForm("bizId")
	mimeType := fh.Header.Get("Content-Type")

	res, err := c.fileSvc.Upload(
		ctx.Request.Context(),
		uint(folderID),
		uint(configID),
		visibility,
		bizType,
		bizID,
		fh.Filename,
		fh.Size,
		mimeType,
		src,
		c.publicBaseURL,
		middleware.GetDataScope(ctx),
	)
	if err != nil {
		response.FailMessage("上传失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// UploadThumbnail 为已有文件上传封面缩略图与视频时长
// @Summary 上传文件封面缩略图
// @Tags 文件存储-文件中心
// @Accept mpfd
// @Produce json
// @Security Bearer
// @Param id path int true "文件 ID"
// @Param thumbnail formData file true "封面图片文件"
// @Param duration formData number false "音视频时长(秒)"
// @Success 200 {object} response.Response{data=dto.FileRes} "成功"
// @Router /api/storage/file/thumbnail/{id} [post]
func (c *FileController) UploadThumbnail(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		response.FailMessage("无效的文件 ID", ctx)
		return
	}
	fh, err := ctx.FormFile("thumbnail")
	if err != nil {
		response.FailMessage("未检测到封面图片: "+err.Error(), ctx)
		return
	}
	src, err := fh.Open()
	if err != nil {
		response.FailMessage("打开封面图片失败: "+err.Error(), ctx)
		return
	}
	defer func() { _ = src.Close() }()

	duration, _ := strconv.ParseFloat(ctx.PostForm("duration"), 64)
	res, err := c.fileSvc.UploadThumbnail(
		ctx.Request.Context(),
		uint(id),
		duration,
		fh.Filename,
		fh.Header.Get("Content-Type"),
		src,
		c.publicBaseURL,
		middleware.GetDataScope(ctx),
	)
	if err != nil {
		response.FailMessage("上传封面失败: "+err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// AccessURL 获取文件短时效签名访问/下载 URL
// @Summary 获取文件访问签名链接
// @Tags 文件存储-文件中心
// @Produce json
// @Security Bearer
// @Param id path int true "文件 ID"
// @Param download query bool false "是否强制附件下载"
// @Success 200 {object} response.Response{data=dto.FileAccessURLRes} "成功"
// @Router /api/storage/file/url/{id} [get]
func (c *FileController) AccessURL(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		response.FailMessage("无效的文件 ID", ctx)
		return
	}
	download := ctx.Query("download") == "1" || ctx.Query("download") == "true"
	res, err := c.fileSvc.GetAccessURL(ctx.Request.Context(), uint(id), download, c.publicBaseURL, middleware.GetDataScope(ctx))
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// RawStream 本地存储签名受控文件流（支持 HTTP Range 音视频拖动播放与断点下载）
// @Summary 访问本地受控文件流
// @Tags 文件存储-文件中心
// @Param id path int true "文件 ID"
// @Param exp query int true "过期时间戳"
// @Param dl query int false "是否附件下载(1/0)"
// @Param sig query string true "HMAC 签名"
// @Success 200 {file} binary "文件流"
// @Router /api/storage/raw/{id} [get]
func (c *FileController) RawStream(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		ctx.Status(http.StatusBadRequest)
		return
	}
	rsc, fileMeta, download, err := c.fileSvc.OpenLocalRaw(
		ctx.Request.Context(),
		uint(id),
		ctx.Query("exp"),
		ctx.Query("dl"),
		ctx.Query("sig"),
	)
	if err != nil {
		ctx.Status(http.StatusForbidden)
		return
	}
	defer func() { _ = rsc.Close() }()

	if fileMeta.MimeType != "" {
		ctx.Header("Content-Type", fileMeta.MimeType)
	}
	if download {
		ctx.Header("Content-Disposition", fmt.Sprintf("attachment; filename*=UTF-8''%s", url.PathEscape(fileMeta.Name)))
	} else {
		ctx.Header("Content-Disposition", fmt.Sprintf("inline; filename*=UTF-8''%s", url.PathEscape(fileMeta.Name)))
	}
	ctx.Header("X-Content-Type-Options", "nosniff")
	http.ServeContent(ctx.Writer, ctx.Request, fileMeta.Name, fileMeta.UpdatedAt, rsc)
}

// ThumbStream 本地存储签名受控封面图流
// @Summary 访问本地受控封面缩略图流
// @Tags 文件存储-文件中心
// @Param id path int true "文件 ID"
// @Param exp query int true "过期时间戳"
// @Param sig query string true "HMAC 签名"
// @Success 200 {file} binary "封面图片流"
// @Router /api/storage/thumb/{id} [get]
func (c *FileController) ThumbStream(ctx *gin.Context) {
	id, err := strconv.ParseUint(ctx.Param("id"), 10, 64)
	if err != nil || id == 0 {
		ctx.Status(http.StatusBadRequest)
		return
	}
	rsc, fileMeta, contentType, err := c.fileSvc.OpenLocalThumb(
		ctx.Request.Context(),
		uint(id),
		ctx.Query("exp"),
		ctx.Query("sig"),
	)
	if err != nil {
		ctx.Status(http.StatusForbidden)
		return
	}
	defer func() { _ = rsc.Close() }()

	if contentType != "" {
		ctx.Header("Content-Type", contentType)
	}
	ctx.Header("Cache-Control", "private, max-age=600")
	ctx.Header("X-Content-Type-Options", "nosniff")
	http.ServeContent(ctx.Writer, ctx.Request, "thumb", fileMeta.UpdatedAt, rsc)
}

// Rename 重命名文件
// @Summary 重命名文件
// @Tags 文件存储-文件中心
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FileRenameReq true "重命名参数"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/file/rename [put]
func (c *FileController) Rename(ctx *gin.Context) {
	var req dto.FileRenameReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	if err := c.fileSvc.Rename(req, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// Move 批量移动文件到指定目录
// @Summary 批量移动文件
// @Tags 文件存储-文件中心
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FileMoveReq true "移动参数"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/file/move [put]
func (c *FileController) Move(ctx *gin.Context) {
	var req dto.FileMoveReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	if err := c.fileSvc.Move(req, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// Visibility 批量更新文件可见性
// @Summary 批量修改文件可见性
// @Tags 文件存储-文件中心
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FileVisibilityReq true "可见性参数"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/file/visibility [put]
func (c *FileController) Visibility(ctx *gin.Context) {
	var req dto.FileVisibilityReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	if err := c.fileSvc.UpdateVisibility(req, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// Delete 批量软删除文件至回收站
// @Summary 移入回收站
// @Tags 文件存储-文件中心
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FileBatchIDsReq true "文件 ID 列表"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/file/delete [post]
func (c *FileController) Delete(ctx *gin.Context) {
	var req dto.FileBatchIDsReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	if err := c.fileSvc.SoftDelete(req.IDs, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// Restore 从回收站批量还原文件
// @Summary 从回收站还原文件
// @Tags 文件存储-文件中心
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FileBatchIDsReq true "文件 ID 列表"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/file/restore [post]
func (c *FileController) Restore(ctx *gin.Context) {
	var req dto.FileBatchIDsReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	if err := c.fileSvc.Restore(req.IDs, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// PermanentDelete 彻底粉碎文件（并在引用计数归零时删除物理对象）
// @Summary 彻底删除文件
// @Tags 文件存储-文件中心
// @Accept json
// @Produce json
// @Security Bearer
// @Param data body dto.FileBatchIDsReq true "文件 ID 列表"
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/file/permanent [post]
func (c *FileController) PermanentDelete(ctx *gin.Context) {
	var req dto.FileBatchIDsReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数校验失败: "+err.Error(), ctx)
		return
	}
	if err := c.fileSvc.PermanentDelete(ctx.Request.Context(), req.IDs, middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// EmptyTrash 清空当前用户数据范围内的回收站
// @Summary 清空回收站
// @Tags 文件存储-文件中心
// @Produce json
// @Security Bearer
// @Success 200 {object} response.Response "成功"
// @Router /api/storage/file/empty-trash [post]
func (c *FileController) EmptyTrash(ctx *gin.Context) {
	if err := c.fileSvc.EmptyTrash(ctx.Request.Context(), middleware.GetDataScope(ctx)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}
