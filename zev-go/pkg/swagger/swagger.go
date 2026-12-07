package swagger

import (
	"bytes"
	"fmt"
	"go/ast"
	"go/format"
	"go/parser"
	"go/token"
	"log/slog"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"sort"
	"strings"

	"github.com/gin-gonic/gin"
)

// crudInfo 保存了用于生成 Swagger 文档的 CRUD 实体及路由元数据。
type crudInfo struct {
	Tag       string // Swagger 分类标签名称 (例如："系统管理-用户")
	BasePath  string // API 路由的基础路径前缀 (例如："/api/system/user")
	PkgPath   string // 实体模型对应的 Go 包路径，用于生成 import 语句 (例如："zev-go/modules/system/entity")
	ModelName string // 实体模型的结构体名称 (例如："User")
}

// crudRegistry 存储所有已注册的 CRUD 实体配置，作为代码生成的数据源。
var crudRegistry []crudInfo

// IsEnabled 返回当前运行环境是否启用 Swagger 文档路由。
// 非生产模式默认开启；生产模式需显式设置 ENABLE_SWAGGER=true 才会暴露。
func IsEnabled() bool {
	return gin.Mode() != gin.ReleaseMode || strings.EqualFold(os.Getenv("ENABLE_SWAGGER"), "true")
}

// Init 自动通过 AST 静态扫描项目源码找出所有带有 swagger_tag 标签的模型，并构建 Swagger 文档
func Init() {
	slog.Info("正在扫描模块模型以生成 Swagger 文档...")

	items, err := scanCrudModules(".")
	if err != nil {
		slog.Error("扫描源码出错", "err", err)
	}
	crudRegistry = items

	// 1. 根据注册的 CRUD 动态生成 swagger 扫描文件
	generateCrudSwagger()

	// 2. 使用协程在后台执行 swag init，避免阻塞主程序启动
	go func() {
		cmd := exec.Command("go", "run", "github.com/swaggo/swag/cmd/swag@latest", "init", "--parseDependency", "--parseInternal")

		output, err := cmd.CombinedOutput()
		if err != nil {
			slog.Error("Swagger 文档自动更新失败", "err", err, "output", string(output))
		} else {
			slog.Info("Swagger 文档自动更新成功")
			host := os.Getenv("HTTP_HOST")
			port := os.Getenv("HTTP_PORT")
			if host == "" {
				host = "localhost"
			}
			if port == "" {
				port = "8080"
			}
			slog.Info("Swagger 地址", "url", fmt.Sprintf("%s:%s/swagger/index.html", host, port))
		}
	}()
}

// scanCrudModules 扫描指定 Go 模块根目录下的 modules 子目录，提取带有 swagger 标签的 CRUD 模型元数据。
func scanCrudModules(repoRoot string) ([]crudInfo, error) {
	var items []crudInfo
	fset := token.NewFileSet()
	modulesDir := filepath.Join(repoRoot, "modules")

	err := filepath.Walk(modulesDir, func(path string, info os.FileInfo, err error) error {
		if err != nil || info.IsDir() || !strings.HasSuffix(path, ".go") {
			return nil
		}

		fileAst, err := parser.ParseFile(fset, path, nil, 0)
		if err != nil {
			return nil
		}

		ast.Inspect(fileAst, func(n ast.Node) bool {
			typeSpec, ok := n.(*ast.TypeSpec)
			if !ok {
				return true
			}
			structType, ok := typeSpec.Type.(*ast.StructType)
			if !ok {
				return true
			}

			modelName := typeSpec.Name.Name
			var tag, basePath string

			for _, field := range structType.Fields.List {
				if field.Tag != nil {
					tagVal := field.Tag.Value
					if strings.Contains(tagVal, "swagger_tag") {
						tag = extractTagValue(tagVal, "swagger_tag")
					}
					if strings.Contains(tagVal, "swagger_path") {
						basePath = extractTagValue(tagVal, "swagger_path")
					}
				}
			}

			if tag != "" || basePath != "" {
				if tag == "" {
					tag = modelName
				}
				if basePath == "" {
					basePath = "/api/auto/" + strings.ToLower(modelName)
				}

				relDir, relErr := filepath.Rel(repoRoot, filepath.Dir(path))
				if relErr != nil {
					return true
				}
				// 统一转换为 Go 导入路径分隔符，屏蔽 Windows 反斜杠差异
				modPath := "zev-go/" + filepath.ToSlash(relDir)

				items = append(items, crudInfo{
					Tag:       tag,
					BasePath:  basePath,
					PkgPath:   modPath,
					ModelName: modelName,
				})
			}
			return true
		})
		return nil
	})
	return items, err
}

// extractTagValue 提取 struct tag 中的特定 key 值
func extractTagValue(structTag, key string) string {
	structTag = strings.Trim(structTag, "`")
	return reflect.StructTag(structTag).Get(key)
}

// generateCrudSwagger 根据 crudRegistry 注册的信息生成 Go 伪代码文件，仅在内容变化时写入磁盘。
func generateCrudSwagger() {
	content, err := renderCrudSwagger(crudRegistry)
	if err != nil {
		slog.Error("生成 CRUD Swagger 源码失败", "err", err)
		return
	}
	if err := writeFileIfChanged("pkg/swagger/docs_crud_generated.go", content); err != nil {
		slog.Error("写入 CRUD Swagger 源码失败", "err", err)
	}
}

// renderCrudSwagger 将 CRUD 实体列表确定性地渲染为经 gofmt 标准格式化的 Go 源码字节流。
func renderCrudSwagger(registry []crudInfo) ([]byte, error) {
	// 复制后按稳定键排序，避免不同 OS/文件系统 filepath.Walk 顺序差异
	items := append([]crudInfo(nil), registry...)
	sort.Slice(items, func(i, j int) bool {
		if items[i].BasePath != items[j].BasePath {
			return items[i].BasePath < items[j].BasePath
		}
		if items[i].ModelName != items[j].ModelName {
			return items[i].ModelName < items[j].ModelName
		}
		if items[i].PkgPath != items[j].PkgPath {
			return items[i].PkgPath < items[j].PkgPath
		}
		return items[i].Tag < items[j].Tag
	})

	// 收集唯一包路径并排序后分配别名，消除 Go map 随机迭代顺序导致的 import 抖动
	pkgSet := make(map[string]struct{})
	for _, info := range items {
		if info.PkgPath != "" {
			pkgSet[info.PkgPath] = struct{}{}
		}
	}
	pkgPaths := make([]string, 0, len(pkgSet))
	for pkg := range pkgSet {
		pkgPaths = append(pkgPaths, pkg)
	}
	sort.Strings(pkgPaths)

	pkgMap := make(map[string]string, len(pkgPaths))
	for i, pkg := range pkgPaths {
		pkgMap[pkg] = fmt.Sprintf("pkg%d", i)
	}

	var sb strings.Builder
	sb.WriteString("// Code generated by swagger.AutoUpdate; DO NOT EDIT.\n")
	sb.WriteString("package swagger\n\nimport (\n")

	for _, pkg := range pkgPaths {
		sb.WriteString(fmt.Sprintf("\t%s %q\n", pkgMap[pkg], pkg))
	}
	// 始终引入 response 包（具名 import），以便 swaggo 能解析注释中的 response.Response / response.PageData 类型
	sb.WriteString("\tresponse \"zev-go/pkg/response\"\n")
	sb.WriteString(")\n\n")

	// 声明 dummy 变量，以避免 Go 编译器报“导入未使用的包”编译错误
	sb.WriteString("var (\n")
	// 引用 response 包中的类型，防止编译器报"imported and not used"
	sb.WriteString("\t_ response.Response\n")
	for _, info := range items {
		if info.PkgPath != "" {
			alias := pkgMap[info.PkgPath]
			sb.WriteString(fmt.Sprintf("\t_ %s.%s\n", alias, info.ModelName))
		}
	}
	sb.WriteString(")\n")

	// 为每个注册的 CRUD 路由生成 5 个基本的 HTTP 接口 Dummy 函数 (Create, Update, Delete, Get, List)
	for i, info := range items {
		alias := pkgMap[info.PkgPath]
		fullModel := fmt.Sprintf("%s.%s", alias, info.ModelName)
		if info.PkgPath == "" {
			fullModel = info.ModelName
		}

		// 1. 创建 (POST /create) — 返回 response.Response{data: <Entity>}
		sb.WriteString(fmt.Sprintf(`
// DummyCreate%d
// @Summary 创建%s
// @Description 创建记录
// @Tags %s
// @Accept json
// @Produce json
// @Security Bearer
// @Param req body %s true "请求体"
// @Success 200 {object} response.Response{data=%s} "成功"
// @Router %s/create [post]
func DummyCreate%d() {}
`, i, info.Tag, info.Tag, fullModel, fullModel, info.BasePath, i))

		// 2. 更新 (PUT /update) — 只返回 response.Response（无 data 实体）
		sb.WriteString(fmt.Sprintf(`
// DummyUpdate%d
// @Summary 更新%s
// @Description 更新记录
// @Tags %s
// @Accept json
// @Produce json
// @Security Bearer
// @Param req body %s true "请求体"
// @Success 200 {object} response.Response "成功"
// @Router %s/update [put]
func DummyUpdate%d() {}
`, i, info.Tag, info.Tag, fullModel, info.BasePath, i))

		// 3. 删除 (DELETE /delete/:id) — 只返回 response.Response
		sb.WriteString(fmt.Sprintf(`
// DummyDelete%d
// @Summary 删除%s
// @Description 根据ID删除记录
// @Tags %s
// @Accept json
// @Produce json
// @Security Bearer
// @Param id path string true "ID"
// @Success 200 {object} response.Response "成功"
// @Router %s/delete/{id} [delete]
func DummyDelete%d() {}
`, i, info.Tag, info.Tag, info.BasePath, i))

		// 4. 获取详情 (GET /get/:id) — 返回 response.Response{data: <Entity>}
		sb.WriteString(fmt.Sprintf(`
// DummyGet%d
// @Summary 获取%s详情
// @Description 获取单条记录详情
// @Tags %s
// @Accept json
// @Produce json
// @Security Bearer
// @Param id path string true "ID"
// @Success 200 {object} response.Response{data=%s} "成功"
// @Router %s/get/{id} [get]
func DummyGet%d() {}
`, i, info.Tag, info.Tag, fullModel, info.BasePath, i))

		// 5. 分页列表 (GET /list) — 返回 response.Response{data: response.PageData{list: []<Entity>}}
		sb.WriteString(fmt.Sprintf(`
// DummyList%d
// @Summary 获取%s列表
// @Description 获取分页列表
// @Tags %s
// @Accept json
// @Produce json
// @Security Bearer
// @Success 200 {object} response.Response{data=response.PageData{list=[]%s}} "成功"
// @Router %s/list [get]
func DummyList%d() {}
`, i, info.Tag, info.Tag, fullModel, info.BasePath, i))
	}

	formatted, err := format.Source([]byte(sb.String()))
	if err != nil {
		return nil, fmt.Errorf("格式化 CRUD Swagger 源码失败: %w", err)
	}
	return formatted, nil
}

// writeFileIfChanged 仅在目标文件不存在或字节内容不一致时才写盘，避免无效写操作刷新 mtime。
func writeFileIfChanged(path string, content []byte) error {
	existing, err := os.ReadFile(path)
	if err == nil && bytes.Equal(existing, content) {
		return nil
	}
	if err != nil && !os.IsNotExist(err) {
		return err
	}
	return os.WriteFile(path, content, 0644)
}
