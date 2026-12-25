#!/usr/bin/env bash
# Zev 一键构建发布包（生成 dist-release/，可直接用于单二进制一体部署或裸机 Nginx/Caddy 部署）
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${ROOT_DIR}/dist-release"
GOOS_TARGET="${GOOS:-$(go env GOOS)}"
GOARCH_TARGET="${GOARCH:-$(go env GOARCH)}"
BIN_NAME="zev-server"
if [ "${GOOS_TARGET}" = "windows" ]; then
  BIN_NAME="zev-server.exe"
fi

echo "==> [1/3] 构建前端静态产物 (zev-web: admin + screen)..."
(cd "${ROOT_DIR}/zev-web" && if [ -f pnpm-lock.yaml ]; then pnpm install --frozen-lockfile; else pnpm install; fi && pnpm build && pnpm run build:screen)

echo "==> [2/3] 编译 Go 后端 (${GOOS_TARGET}/${GOARCH_TARGET})..."
rm -rf "${OUT_DIR}"
mkdir -p "${OUT_DIR}/modules/system/seed" "${OUT_DIR}/modules/agent/seed" "${OUT_DIR}/modules/storage/seed"
(cd "${ROOT_DIR}/zev-go" && CGO_ENABLED=0 GOOS="${GOOS_TARGET}" GOARCH="${GOARCH_TARGET}" go build -trimpath -ldflags="-s -w" -o "${OUT_DIR}/${BIN_NAME}" ./main.go)

echo "==> [3/3] 打包静态资源、种子数据与部署模板..."
cp -R "${ROOT_DIR}/zev-web/apps/admin/dist" "${OUT_DIR}/web-dist"
cp -R "${ROOT_DIR}/zev-web/apps/screen/dist" "${OUT_DIR}/web-dist/screen"
cp "${ROOT_DIR}/zev-go/modules/system/seed/seed.json" "${OUT_DIR}/modules/system/seed/seed.json"
cp "${ROOT_DIR}/zev-go/modules/agent/seed/seed.json" "${OUT_DIR}/modules/agent/seed/seed.json"
cp "${ROOT_DIR}/zev-go/modules/storage/seed/seed.json" "${OUT_DIR}/modules/storage/seed/seed.json"
cp -R "${ROOT_DIR}/deploy" "${OUT_DIR}/deploy"
cp "${ROOT_DIR}/.env.example" "${OUT_DIR}/.env.example"

echo ""
echo "发布包已生成: ${OUT_DIR}"
echo "快速单二进制启动示例:"
echo "  cd ${OUT_DIR} && cp .env.example .env"
echo "  GIN_MODE=release WEB_DIST_DIR=./web-dist ./${BIN_NAME}"
