# 全局基础镜像加速前缀（留空默认直连 Docker Hub，例如 docker.m.daocloud.io/）
ARG DOCKER_MIRROR=

# Base system
FROM ${DOCKER_MIRROR}library/node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ARG NPM_REGISTRY=
RUN if [ -n "$NPM_REGISTRY" ]; then npm config set registry "$NPM_REGISTRY"; fi \
    && npm install -g pnpm@10.24.0 \
    && pnpm config set store-dir /pnpm/store \
    && if [ -n "$NPM_REGISTRY" ]; then pnpm config set registry "$NPM_REGISTRY"; fi
WORKDIR /app

# Dependency installation stage (shared by dev and builder)
FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY apps/admin/package.json ./apps/admin/
COPY packages/ui/package.json ./packages/ui/
COPY packages/bot-avatar/package.json ./packages/bot-avatar/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    if [ -f pnpm-lock.yaml ]; then pnpm install --frozen-lockfile; else pnpm install; fi

# Dev stage (Vite)
FROM deps AS dev
COPY . .
EXPOSE 5173
CMD ["pnpm", "dev", "--host", "0.0.0.0"]

# Build stage
FROM deps AS builder
COPY . .
RUN pnpm build

# Storybook static build stage
FROM deps AS storybook-builder
COPY . .
ENV STORYBOOK_DISABLE_TELEMETRY=1
RUN pnpm run build-storybook

# Storybook static runtime stage (nginx on 6006, no hot-reload overhead)
FROM ${DOCKER_MIRROR}library/nginx:1.27-alpine AS storybook
COPY --from=storybook-builder /app/apps/admin/storybook-static /usr/share/nginx/html
RUN printf 'server {\n  listen 6006;\n  server_name _;\n  root /usr/share/nginx/html;\n  index index.html;\n  location / {\n    try_files $uri $uri/ /index.html;\n  }\n}\n' > /etc/nginx/conf.d/default.conf
EXPOSE 6006
CMD ["nginx", "-g", "daemon off;"]

# Prod stage (nginx)
FROM ${DOCKER_MIRROR}library/nginx:1.27-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/admin/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1:80/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]
