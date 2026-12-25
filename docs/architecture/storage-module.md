# ZEV 文件存储与多对象存储架构手册

本文档说明 ZEV 通用文件中心与多对象存储底座的架构设计、Docker 一键接入方式、多渠道热切换机制及前后端复用规范。

---

## 1. 总体分层与驱动抽象

```mermaid
flowchart LR
    subgraph Web["zev-web (apps/admin)"]
        FILES["文件中心\n(storage/files/index)"]
        CFG["存储配置\n(storage/config/index)"]
        PICKER["通用组件\n<FilePickerDialog> / <FilePreviewModal> / UploadFloatingTray"]
    end

    subgraph Mod["zev-go/modules/storage"]
        CTRL["controller/\n参数绑定 + pkg/response + Range 流式代理"]
        SVC["service/\nConfig / Folder / Tag / File / Upload 状态机"]
        ENT["entity/\n6 张元数据与分片状态表"]
    end

    subgraph Pkg["zev-go/pkg/storage"]
        MGR["Manager\n按 config_id + version 缓存驱动"]
        LOCAL["LocalDriver\n本地磁盘 + 原子写 + 临时分片合并"]
        S3["S3Driver (aws-sdk-go-v2)\n内/外网双 Client + Presign + Multipart + CORS"]
    end

    Web --> CTRL --> SVC --> MGR
    SVC --> ENT
    MGR --> LOCAL
    MGR --> S3
```

### 关键设计原则
1. **业务层不绑定任何具体存储厂商**：底层仅实现 `local` 与通用 `s3`（`aws-sdk-go-v2/service/s3`）两套驱动，RustFS、阿里云 OSS、腾讯云 COS、Cloudflare R2、AWS S3 及私有 S3 网关统一通过 `S3Driver` + 厂商预设模板支撑。
2. **多渠道零重启热切换与存量不断链**：
   - `pkg/storage.Manager` 按 `config_id + updated_at` 缓存驱动实例，后台修改渠道配置时立即调用 `Invalidate(id)` 重建。
   - 每条文件记录持久化上传时的 `config_id`、`bucket`、`object_key`。切换默认写入渠道后，**新上传走新渠道，历史文件仍按原 `config_id` 路由读取、签名与删除**。
3. **凭据加密统一底座与密钥变更自愈**：渠道 `AccessKey` / `SecretKey` 与本地签名 URL 的 HMAC 密钥统一走 [pkg/secret](../../zev-go/pkg/secret/secret.go)（AES-256-GCM + `APP_SECRET_KEY` / `AGENT_SECRET_KEY` / `JWT_SECRET` 兼容派生），且 [sanitize.go](../../zev-go/pkg/logger/sanitize.go) 已屏蔽 `access_key`、`secret_key` 进入审计日志。当环境变量密钥轮换导致存量密文解密失败时，启动期 `reconcileEncryptedCredentials` 会尝试通过 `secret.DecryptWithFallback`（历史回退密钥）或环境引导明文自动重加密自愈。
4. **S3 / RustFS 自动建桶与启动预热**：`S3Driver` 在 `Put`、`InitMultipart`、`PresignPut`、`ConfigureCORS` 写入口前调用 `ensureBucket(ctx)`（`atomic.Bool` 缓存免重复 RTT），并在服务启动时通过 `warmDefaultS3Bucket()` 非阻塞预热默认桶，杜绝首次接入报 `NoSuchBucket`。

---

## 2. Docker 单命令部署与存储模式选择

在根目录 `.env` 中配置 **`COMPOSE_FILE`**（开发/生产）与 **`STORAGE_PROVIDER`**（存储渠道），然后统一执行 **`docker compose up -d`**：

| 运行模式（`COMPOSE_FILE`） | `STORAGE_PROVIDER` | 实际启用的容器 | 说明 |
| :--- | :--- | :--- | :--- |
| 开发（`docker-compose.yml:docker-compose.override.yml`） | `local` | `db`, `backend`, `frontend`, `screen`, `storybook` | 开发默认模式，使用本地卷 `storage-data` 开箱即用 |
| 开发（`docker-compose.yml:docker-compose.override.yml`） | `rustfs` | `db`, `backend`, `frontend`, `screen`, `storybook`, `rustfs` | 开发模式 + 自建 RustFS（暴露 API `9000` 与控制台 `9001`） |
| 生产（`docker-compose.yml:docker-compose.prod.yml`） | `local` | `db`, `backend`, `frontend`, `screen` | 生产轻量模式，Nginx 统一入口 `WEB_PORT`（默认 `80`），大屏 `SCREEN_PORT` / `/screen/` |
| 生产（`docker-compose.yml:docker-compose.prod.yml`） | `rustfs` | `db`, `backend`, `frontend`, `screen`, `rustfs` | 生产模式 + 自建 RustFS（`9000` 默认绑定 `RUSTFS_BIND_HOST=127.0.0.1` 供反代） |
| 生产（`docker-compose.yml:docker-compose.prod.yml`） | `s3` | `db`, `backend`, `frontend`, `screen` | 生产模式 + 外部公有云对象存储（阿里云 OSS / COS / R2 / AWS S3） |

### 首次启动自动引导（不覆盖后续人工切换）
当数据库 `storage_configs` 表为空时，后端 `ConfigService.EnsureDefaultConfig` 会自动读取 `.env` 初始化初始渠道：
- **`STORAGE_PROVIDER=local`**：创建「默认本地存储」（设为默认）。
- **`STORAGE_PROVIDER=rustfs`**：创建「默认本地存储」（备选）与「RustFS 对象存储」（设为默认，`use_path_style=true`）。
- **`STORAGE_PROVIDER=s3`**：当 `S3_ENDPOINT` 与 `S3_BUCKET` 非空时，自动创建「默认本地存储」（备选）与「公有云对象存储」（设为默认）。

---

## 3. 内外网双 Endpoint 与 CORS 避坑说明

1. **Docker / 反代双 Endpoint**：
   - S3 v4 签名将请求 `Host` 计入签名摘要。若 Docker 内部通过 `http://rustfs:9000` 生成预签名 URL 后简单替换域名给浏览器使用，会导致 `SignatureDoesNotMatch`。
   - `S3Driver` 在内部维护两个客户端：`client` 连接内网 `Endpoint`（如 `http://rustfs:9000`），`presignClient` 绑定浏览器可达的 `PublicEndpoint`（如 `http://localhost:9000` 或 `https://oss.example.com`），保证服务端直通与客户端直传签名均 100% 合法。
2. **浏览器直传 CORS 与 `ETag`**：
   - 分片直传 S3 / RustFS 必须允许 `GET / PUT / POST / HEAD` 并**在 `ExposeHeaders` 暴露 `ETag`**，否则前端无法读取分片校验值进行合并。
   - 在后台「文件存储 → 存储配置」点击行内 **「一键配置 CORS」** 即可自动完成存储桶 CORS 规则下发。

### 常见厂商预设参数参考

| 预设 | `driver` | `use_path_style` | 典型 `endpoint` |
| :--- | :--- | :--- | :--- |
| **RustFS（推荐自建）** | `s3` | `true` | 内网 `http://rustfs:9000` / 外网 `http://localhost:9000` |
| **阿里云 OSS** | `s3` | `false` | `https://oss-cn-hangzhou.aliyuncs.com` |
| **腾讯云 COS** | `s3` | `false` | `https://cos.ap-guangzhou.myqcloud.com` |
| **Cloudflare R2** | `s3` | `true` | `https://<account-id>.r2.cloudflarestorage.com` |
| **本地磁盘** | `local` | `-` | `base_path` 填 `./storage_data`（容器内 `/app/storage_data`） |

---

## 4. 上传链路与物理安全删除

1. **全量体量自适应上传**：
   - **哈希计算**：前端 [file-hash.ts](../../zev-web/apps/admin/src/components/storage/file-hash.ts) 在支持时复用 `crypto.subtle`，非 HTTPS 局域网自动降级至纯 TypeScript 增量分块 SHA-256，不阻塞主线程。
   - **哈希秒传**：`POST /api/storage/file/check-hash` 命中同渠道 `sha256 + size` 且底层 `Stat` 存在时，直接创建新元数据记录复用物理对象。
   - **中小文件（≤ 20MB）**：`POST /api/storage/file/upload` 流式落临时文件完成魔数探测与校验后写入目标驱动。
   - **大文件（> 20MB）**：走 `storage_upload_tasks` 分片状态机（`init` 自动续传未过期同哈希任务 → 批量签发分片地址并 3 路并发上传 → `complete` 合并入库；后台协程每 30 分钟清理过期孤儿分片）。
2. **引用计数安全删除**：
   - 软删除仅标记 `deleted_at` 进入回收站；彻底删除或清空回收站时，事务清理元数据与标签关联后，检查 `(config_id, object_key)` 剩余引用数，**仅当引用计数归零时才删除底层物理对象**，防止误删秒传共享文件。

---

## 5. 前端通用组件复用指引

业务模块如需接入文件上传与资产选择，直接从 `@/components/storage` 导入：

- **`<FilePickerDialog>`**：支持单选/多选、按 `category`/`accept`/`bizType` 过滤、目录检索与弹窗内直接上传并选中。
- **`<FilePreviewModal>`**：统一图片缩放旋转切图、PDF 内嵌、音视频 Range 拖动播放、Markdown/代码文本预览。
- **`useUploadStore`**：全局多任务上传队列，配合挂载在 `DashboardLayout` 的 `<UploadFloatingTray>` 实现切换页面不断传。
