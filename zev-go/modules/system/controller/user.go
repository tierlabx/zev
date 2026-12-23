package controller

import (
	"net/http"
	"os"
	"strconv"

	"zev-go/modules/system/dto"
	"zev-go/modules/system/entity"
	"zev-go/modules/system/service"
	"zev-go/pkg/crud"
	"zev-go/pkg/logger"
	"zev-go/pkg/middleware"
	"zev-go/pkg/presence"
	"zev-go/pkg/response"

	"github.com/gin-gonic/gin"
)

type UserController struct {
	*crud.BaseController[entity.User]
	userService *service.UserService
	roleService *service.RoleService
	menuService *service.MenuService
}

func NewUserController(userService *service.UserService, roleService *service.RoleService, menuService *service.MenuService) *UserController {
	return &UserController{
		BaseController: crud.NewBaseController[entity.User](userService.BaseService),
		userService:    userService,
		roleService:    roleService,
		menuService:    menuService,
	}
}

// Create 重写创建用户，支持密码加密
// @Summary 创建用户
// @Tags 系统管理-用户
// @Accept json
// @Produce json
func (c *UserController) Create(ctx *gin.Context) {
	var req dto.UserCreateUpdateReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数错误", ctx)
		return
	}

	if err := c.userService.CreateUser(middleware.GetDataScope(ctx), req); err != nil {
		response.FailMessage("创建失败: "+err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// Update 重写更新用户，支持密码不修改
// @Summary 更新用户
// @Tags 系统管理-用户
// @Accept json
// @Produce json
// @Param req body dto.UserCreateUpdateReq true "用户信息"
// @Success 200 {object} response.Response "成功"
// @Router /api/system/user/update [put]
func (c *UserController) Update(ctx *gin.Context) {
	var req dto.UserCreateUpdateReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("参数错误", ctx)
		return
	}

	if err := c.userService.UpdateUser(middleware.GetDataScope(ctx), req); err != nil {
		response.FailMessage("更新失败: "+err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// Delete 删除用户（校验数据权限与超管保护）
// @Summary 删除用户
// @Tags 系统管理-用户
// @Produce json
// @Param id path int true "用户ID"
// @Security Bearer
// @Success 200 {object} response.Response "成功"
// @Router /api/system/user/delete/{id} [delete]
func (c *UserController) Delete(ctx *gin.Context) {
	id, err := strconv.Atoi(ctx.Param("id"))
	if err != nil || id <= 0 {
		response.FailMessage("无效的用户ID", ctx)
		return
	}

	if err := c.userService.DeleteUser(middleware.GetDataScope(ctx), uint(id)); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.Success(ctx)
}

// Get 获取单条用户详情（校验数据权限）
// @Summary 获取用户详情
// @Tags 系统管理-用户
// @Produce json
// @Param id path int true "用户ID"
// @Security Bearer
// @Success 200 {object} response.Response{data=entity.User} "成功"
// @Router /api/system/user/get/{id} [get]
func (c *UserController) Get(ctx *gin.Context) {
	id, err := strconv.Atoi(ctx.Param("id"))
	if err != nil || id <= 0 {
		response.FailMessage("无效的用户ID", ctx)
		return
	}

	user, err := c.userService.GetUserByID(middleware.GetDataScope(ctx), uint(id))
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}
	response.SuccessData(user, ctx)
}

// Captcha 获取登录图形验证码
// @Summary 获取登录图形验证码
// @Description 生成用于登录校验的 Base64 图形验证码
// @Tags 系统管理-用户
// @Produce json
// @Success 200 {object} response.Response{data=dto.CaptchaRes} "成功"
// @Router /api/system/captcha [get]
func (c *UserController) Captcha(ctx *gin.Context) {
	res, err := c.userService.GenerateCaptcha()
	if err != nil {
		response.FailMessage("验证码生成失败", ctx)
		return
	}
	response.SuccessData(res, ctx)
}

// Login 用户登录
// @Summary 用户登录
// @Description 使用账号、密码和图形验证码登录
// @Tags 系统管理-用户
// @Accept json
// @Produce json
// @Param req body dto.LoginReq true "登录信息"
// @Success 200 {object} response.Response{data=dto.LoginRes} "成功"
// @Router /api/system/login [post]
func (c *UserController) Login(ctx *gin.Context) {
	var req dto.LoginReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("请求参数错误", ctx)
		return
	}

	ua := ctx.Request.UserAgent()
	browser, osName := logger.ParseUserAgent(ua)
	meta := dto.ClientMeta{
		IP:        ctx.ClientIP(),
		UserAgent: logger.TruncateString(ua, 500),
		Browser:   browser,
		OS:        osName,
		RequestID: middleware.GetRequestID(ctx),
	}

	res, err := c.userService.Login(req, meta)
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}

	response.SuccessData(res, ctx)
}

// Register 开放注册新用户
// @Summary 用户注册
// @Description 注册新账号，未指定头像时自动随机分配内置形象，成功后签发登录令牌
// @Tags 系统管理-用户
// @Accept json
// @Produce json
// @Param req body dto.RegisterReq true "注册信息"
// @Success 200 {object} response.Response{data=dto.LoginRes} "成功"
// @Router /api/system/register [post]
func (c *UserController) Register(ctx *gin.Context) {
	var req dto.RegisterReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("请求参数有误，请检查用户名(3~32位)、密码(6~64位)及验证码", ctx)
		return
	}

	ua := ctx.Request.UserAgent()
	browser, osName := logger.ParseUserAgent(ua)
	meta := dto.ClientMeta{
		IP:        ctx.ClientIP(),
		UserAgent: logger.TruncateString(ua, 500),
		Browser:   browser,
		OS:        osName,
		RequestID: middleware.GetRequestID(ctx),
	}

	res, err := c.userService.Register(req, meta)
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}

	response.SuccessData(res, ctx)
}

// UploadAvatar 上传用户自定义头像图片
// @Summary 上传用户头像
// @Description 接收 PNG/JPG/WebP/GIF 图片（<=5MB）并持久化，返回永久访问地址
// @Tags 系统管理-用户
// @Accept mpfd
// @Produce json
// @Security Bearer
// @Param file formData file true "头像图片文件"
// @Success 200 {object} response.Response{data=dto.AvatarUploadRes} "成功"
// @Router /api/system/user/avatar [post]
func (c *UserController) UploadAvatar(ctx *gin.Context) {
	userID, ok := getCurrentUserID(ctx)
	if !ok {
		return
	}

	fh, err := ctx.FormFile("file")
	if err != nil {
		response.FailMessage("未检测到上传头像文件", ctx)
		return
	}
	src, err := fh.Open()
	if err != nil {
		response.FailMessage("打开上传文件失败", ctx)
		return
	}
	defer func() { _ = src.Close() }()

	urlStr, err := c.userService.UploadAvatar(userID, fh.Size, src)
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}

	response.SuccessData(dto.AvatarUploadRes{URL: urlStr}, ctx)
}

// ServeAvatar 公开只读输出已上传的用户头像图片流（支持 WebGL CORS 纹理读取）
// @Summary 访问用户头像图片
// @Tags 系统管理-用户
// @Param filename path string true "头像文件名"
// @Success 200 {file} binary "图片流"
// @Router /api/system/avatar/{filename} [get]
func (c *UserController) ServeAvatar(ctx *gin.Context) {
	filename := ctx.Param("filename")
	fullPath, err := c.userService.ResolveAvatarFilePath(filename)
	if err != nil {
		ctx.Status(http.StatusNotFound)
		return
	}

	f, err := os.Open(fullPath)
	if err != nil {
		ctx.Status(http.StatusNotFound)
		return
	}
	defer func() { _ = f.Close() }()

	info, err := f.Stat()
	if err != nil {
		ctx.Status(http.StatusNotFound)
		return
	}

	ctx.Header("Cache-Control", "public, max-age=31536000, immutable")
	ctx.Header("X-Content-Type-Options", "nosniff")
	http.ServeContent(ctx.Writer, ctx.Request, filename, info.ModTime(), f)
}

// Logout 用户退出登录
// @Summary 用户退出登录
// @Description 退出登录
// @Tags 系统管理-用户
// @Accept json
// @Produce json
// @Security Bearer
// @Success 200 {object} response.Response "成功"
// @Router /api/system/logout [post]
func (c *UserController) Logout(ctx *gin.Context) {
	if userIDAny, exists := ctx.Get("userID"); exists {
		if uid, ok := userIDAny.(uint); ok {
			presence.Remove(uid)
		}
	}
	response.Success(ctx)
}

// OnlineUsers 获取当前在线活跃用户列表（近 10 分钟活跃）
func (c *UserController) OnlineUsers(ctx *gin.Context) {
	userID, ok := getCurrentUserID(ctx)
	if !ok {
		return
	}
	presence.Touch(userID)
	list, err := c.userService.GetOnlineUsers(userID)
	if err != nil {
		response.FailMessage("获取在线用户失败", ctx)
		return
	}
	response.SuccessData(map[string]any{
		"list":  list,
		"total": len(list),
	}, ctx)
}

// AssignRole 分配角色
// @Summary 分配角色
// @Description 给用户分配角色
// @Tags 系统管理-用户
// @Accept json
// @Produce json
// @Param id path int true "用户ID"
// @Param req body dto.AssignUserRoleReq true "角色ID"
// @Security Bearer
// @Success 200 {object} response.Response "成功"
// @Router /api/system/user/role/{id} [post]
func (c *UserController) AssignRole(ctx *gin.Context) {
	id, err := strconv.Atoi(ctx.Param("id"))
	if err != nil || id <= 0 {
		response.FailMessage("无效的用户ID", ctx)
		return
	}

	var req dto.AssignUserRoleReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("请求参数错误", ctx)
		return
	}

	roleIDs := req.RoleIDs
	if len(roleIDs) == 0 && req.RoleID > 0 {
		roleIDs = []uint{req.RoleID}
	}

	if err := c.userService.AssignRoles(middleware.GetDataScope(ctx), uint(id), roleIDs); err != nil {
		response.FailMessage("分配角色失败: "+err.Error(), ctx)
		return
	}

	response.Success(ctx)
}

func getCurrentUserID(ctx *gin.Context) (uint, bool) {
	userIDAny, exists := ctx.Get("userID")
	if !exists {
		response.FailUnauthorized("无法获取用户信息", ctx)
		return 0, false
	}

	userID, ok := userIDAny.(uint)
	if !ok {
		response.FailMessage("用户ID格式错误", ctx)
		return 0, false
	}
	return userID, true
}

// UserInfo 获取当前登录用户信息（含角色、权限、菜单树）
// @Summary 获取当前用户信息
// @Description 获取当前登录用户的个人信息、角色、权限标识和菜单树
// @Tags 系统管理-用户
// @Produce json
// @Security Bearer
// @Success 200 {object} response.Response{data=dto.UserInfoRes} "成功"
// @Router /api/system/user/info [get]
func (c *UserController) UserInfo(ctx *gin.Context) {
	userID, ok := getCurrentUserID(ctx)
	if !ok {
		return
	}

	res, err := c.userService.GetUserInfo(userID)
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}

	response.SuccessData(res, ctx)
}

// UpdateProfile 更新当前登录用户的个人资料
// @Summary 更新个人资料
// @Description 当前登录用户自助修改昵称、邮箱与头像
// @Tags 系统管理-用户
// @Accept json
// @Produce json
// @Param req body dto.UpdateProfileReq true "个人资料"
// @Security Bearer
// @Success 200 {object} response.Response{data=dto.UserInfoRes} "成功"
// @Router /api/system/user/profile [put]
func (c *UserController) UpdateProfile(ctx *gin.Context) {
	userID, ok := getCurrentUserID(ctx)
	if !ok {
		return
	}

	var req dto.UpdateProfileReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("请求参数格式有误，请检查昵称与邮箱格式", ctx)
		return
	}

	res, err := c.userService.UpdateProfile(userID, req)
	if err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}

	response.SuccessData(res, ctx)
}

// ChangePassword 修改当前登录用户密码
// @Summary 修改个人密码
// @Description 校验当前密码后更新为新密码
// @Tags 系统管理-用户
// @Accept json
// @Produce json
// @Param req body dto.ChangePasswordReq true "密码修改信息"
// @Security Bearer
// @Success 200 {object} response.Response "成功"
// @Router /api/system/user/password [put]
func (c *UserController) ChangePassword(ctx *gin.Context) {
	userID, ok := getCurrentUserID(ctx)
	if !ok {
		return
	}

	var req dto.ChangePasswordReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		response.FailMessage("请求参数格式有误，新密码长度需在 6 到 64 位之间", ctx)
		return
	}

	if err := c.userService.ChangePassword(userID, req); err != nil {
		response.FailMessage(err.Error(), ctx)
		return
	}

	response.Success(ctx)
}

// List 重写获取用户列表，支持 keyword、deptId、status 搜索并自动应用数据范围过滤
// @Summary 获取用户列表
// @Description 获取分页用户列表，支持按关键词、部门子树与状态筛选，受角色数据权限约束
// @Tags 系统管理-用户
// @Produce json
// @Security Bearer
// @Param page query int false "页码"
// @Param pageSize query int false "每页数量"
// @Param keyword query string false "搜索关键词"
// @Param deptId query int false "部门ID"
// @Param status query int false "状态(0正常 1禁用)"
// @Success 200 {object} response.Response "成功"
// @Router /api/system/user/list [get]
func (c *UserController) List(ctx *gin.Context) {
	page, _ := strconv.Atoi(ctx.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(ctx.DefaultQuery("pageSize", "10"))
	keyword := ctx.Query("keyword")
	deptID, _ := strconv.Atoi(ctx.DefaultQuery("deptId", "0"))
	roleID, _ := strconv.Atoi(ctx.DefaultQuery("roleId", "0"))
	var statusPtr *int
	if statusStr := ctx.Query("status"); statusStr != "" {
		if sVal, err := strconv.Atoi(statusStr); err == nil {
			statusPtr = &sVal
		}
	}

	list, total, err := c.userService.ListWithFilter(middleware.GetDataScope(ctx), page, pageSize, keyword, uint(deptID), uint(roleID), statusPtr)
	if err != nil {
		response.FailMessage("获取列表失败", ctx)
		return
	}

	response.SuccessData(map[string]interface{}{
		"list":  list,
		"total": total,
	}, ctx)
}
