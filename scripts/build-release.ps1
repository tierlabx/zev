# Zev Windows 一键构建发布包（生成 dist-release\，可直接用于单二进制一体部署或裸机部署）
param(
    [string]$TargetOS = "windows",
    [string]$TargetArch = "amd64"
)

$ErrorActionPreference = "Stop"
$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$OutDir = Join-Path $RootDir "dist-release"
$BinName = if ($TargetOS -eq "windows") { "zev-server.exe" } else { "zev-server" }

Write-Host "==> [1/3] 构建前端静态产物 (zev-web: admin + screen)..." -ForegroundColor Cyan
Push-Location (Join-Path $RootDir "zev-web")
try {
    if (Test-Path "pnpm-lock.yaml") { pnpm install --frozen-lockfile } else { pnpm install }
    pnpm build
    pnpm run build:screen
} finally {
    Pop-Location
}

Write-Host "==> [2/3] 编译 Go 后端 ($TargetOS/$TargetArch)..." -ForegroundColor Cyan
if (Test-Path $OutDir) { Remove-Item -Recurse -Force $OutDir }
New-Item -ItemType Directory -Force -Path `
    (Join-Path $OutDir "modules\system\seed"), `
    (Join-Path $OutDir "modules\agent\seed"), `
    (Join-Path $OutDir "modules\storage\seed") | Out-Null

Push-Location (Join-Path $RootDir "zev-go")
try {
    $env:CGO_ENABLED = "0"
    $env:GOOS = $TargetOS
    $env:GOARCH = $TargetArch
    go build -trimpath -ldflags="-s -w" -o (Join-Path $OutDir $BinName) ./main.go
} finally {
    Pop-Location
}

Write-Host "==> [3/3] 打包静态资源、种子数据与部署模板..." -ForegroundColor Cyan
Copy-Item -Recurse -Force (Join-Path $RootDir "zev-web\apps\admin\dist") (Join-Path $OutDir "web-dist")
Copy-Item -Recurse -Force (Join-Path $RootDir "zev-web\apps\screen\dist") (Join-Path $OutDir "web-dist\screen")
Copy-Item -Force (Join-Path $RootDir "zev-go\modules\system\seed\seed.json") (Join-Path $OutDir "modules\system\seed\seed.json")
Copy-Item -Force (Join-Path $RootDir "zev-go\modules\agent\seed\seed.json") (Join-Path $OutDir "modules\agent\seed\seed.json")
Copy-Item -Force (Join-Path $RootDir "zev-go\modules\storage\seed\seed.json") (Join-Path $OutDir "modules\storage\seed\seed.json")
Copy-Item -Recurse -Force (Join-Path $RootDir "deploy") (Join-Path $OutDir "deploy")
Copy-Item -Force (Join-Path $RootDir ".env.example") (Join-Path $OutDir ".env.example")

Write-Host ""
Write-Host "发布包已生成: $OutDir" -ForegroundColor Green
Write-Host "快速单二进制启动示例 (PowerShell):"
Write-Host "  cd `"$OutDir`"; Copy-Item .env.example .env"
Write-Host "  `$env:GIN_MODE='release'; `$env:WEB_DIST_DIR='./web-dist'; .\$BinName"
