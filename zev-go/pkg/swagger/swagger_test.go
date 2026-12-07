package swagger

import (
	"bytes"
	"go/format"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestRenderCrudSwaggerMatchesGofmt(t *testing.T) {
	input := []crudInfo{
		{
			Tag:       "系统管理-用户",
			BasePath:  "/api/system/user",
			PkgPath:   "zev-go/modules/system/entity",
			ModelName: "User",
		},
		{
			Tag:       "智能体-工作流",
			BasePath:  "/api/agent/workflow",
			PkgPath:   "zev-go/modules/agent/entity",
			ModelName: "Workflow",
		},
	}

	got, err := renderCrudSwagger(input)
	if err != nil {
		t.Fatalf("renderCrudSwagger 返回意外错误: %v", err)
	}

	formatted, err := format.Source(got)
	if err != nil {
		t.Fatalf("format.Source 失败: %v", err)
	}

	if !bytes.Equal(got, formatted) {
		t.Fatalf("renderCrudSwagger 输出与 format.Source 不一致")
	}

	// 验证 var (...) 与首个 DummyCreate0 之间不存在多余空行
	if bytes.Contains(got, []byte(")\n\n\n// DummyCreate0")) {
		t.Fatalf("生成结果包含冗余双空行")
	}
}

func TestRenderCrudSwaggerDeterministicAcrossOrderAndRuns(t *testing.T) {
	itemsA := []crudInfo{
		{Tag: "模块C", BasePath: "/api/c/item", PkgPath: "zev-go/modules/c/entity", ModelName: "ItemC"},
		{Tag: "模块A", BasePath: "/api/a/item", PkgPath: "zev-go/modules/a/entity", ModelName: "ItemA"},
		{Tag: "模块B", BasePath: "/api/b/item", PkgPath: "zev-go/modules/b/entity", ModelName: "ItemB"},
		{Tag: "模块A2", BasePath: "/api/a/alpha", PkgPath: "zev-go/modules/a/entity", ModelName: "Alpha"},
	}
	itemsB := []crudInfo{
		itemsA[2],
		itemsA[3],
		itemsA[0],
		itemsA[1],
	}

	baseline, err := renderCrudSwagger(itemsA)
	if err != nil {
		t.Fatalf("baseline renderCrudSwagger 失败: %v", err)
	}

	// 验证打乱输入顺序及多次重复调用均得到完全一致的字节输出
	for i := 0; i < 30; i++ {
		gotA, err := renderCrudSwagger(itemsA)
		if err != nil {
			t.Fatalf("第 %d 次 renderCrudSwagger(itemsA) 失败: %v", i, err)
		}
		gotB, err := renderCrudSwagger(itemsB)
		if err != nil {
			t.Fatalf("第 %d 次 renderCrudSwagger(itemsB) 失败: %v", i, err)
		}
		if !bytes.Equal(baseline, gotA) {
			t.Fatalf("第 %d 次调用 renderCrudSwagger(itemsA) 结果发生漂移", i)
		}
		if !bytes.Equal(baseline, gotB) {
			t.Fatalf("打乱输入顺序后 renderCrudSwagger(itemsB) 结果不一致")
		}
	}
}

func TestWriteFileIfChangedPreservesMtimeWhenUnchanged(t *testing.T) {
	dir := t.TempDir()
	target := filepath.Join(dir, "sample.go")
	initial := []byte("package sample\n")

	if err := writeFileIfChanged(target, initial); err != nil {
		t.Fatalf("首次写入失败: %v", err)
	}

	// 回拨 mtime，以明确区分“未触碰磁盘”与“覆盖写入”
	past := time.Now().Add(-2 * time.Hour).Truncate(time.Second)
	if err := os.Chtimes(target, past, past); err != nil {
		t.Fatalf("设置测试 mtime 失败: %v", err)
	}

	if err := writeFileIfChanged(target, initial); err != nil {
		t.Fatalf("相同内容二次调用失败: %v", err)
	}

	infoAfterSame, err := os.Stat(target)
	if err != nil {
		t.Fatalf("Stat 失败: %v", err)
	}
	if !infoAfterSame.ModTime().Equal(past) {
		t.Fatalf("内容未变化却修改了文件 mtime: got=%v want=%v", infoAfterSame.ModTime(), past)
	}

	updated := []byte("package sample\n\nvar X = 1\n")
	if err := writeFileIfChanged(target, updated); err != nil {
		t.Fatalf("变更内容写入失败: %v", err)
	}
	got, err := os.ReadFile(target)
	if err != nil {
		t.Fatalf("读取更新后文件失败: %v", err)
	}
	if !bytes.Equal(got, updated) {
		t.Fatalf("文件内容未更新: got=%q want=%q", got, updated)
	}
}

func TestRepoCrudGeneratedMatchesRenderAndGofmt(t *testing.T) {
	items, err := scanCrudModules(filepath.Join("..", ".."))
	if err != nil {
		t.Fatalf("扫描仓库 modules 失败: %v", err)
	}
	expected, err := renderCrudSwagger(items)
	if err != nil {
		t.Fatalf("renderCrudSwagger 失败: %v", err)
	}
	formatted, err := format.Source(expected)
	if err != nil {
		t.Fatalf("format.Source 失败: %v", err)
	}
	if !bytes.Equal(expected, formatted) {
		t.Fatalf("仓库 modules 渲染输出与 gofmt 不一致")
	}

	actual, err := os.ReadFile("docs_crud_generated.go")
	if err != nil {
		t.Fatalf("读取 docs_crud_generated.go 失败: %v", err)
	}
	if !bytes.Equal(actual, expected) {
		t.Fatalf("docs_crud_generated.go 与当前 modules 扫描渲染结果不一致，请更新生成文件")
	}
}
