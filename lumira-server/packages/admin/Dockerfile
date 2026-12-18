# =============================================================================
# Lumira Admin（Next.js 后台）生产镜像 —— 自托管于国内生产服务器
# 部署形态：nginx 把 https://<域名>/admin/* 反代到本容器（basePath=/admin），
# 与 Vercel 部署并存互不影响（Vercel 不经过本 Dockerfile）。
#
# 构建上下文 = lumira-server/（monorepo 根），compose 中配置：
#   build:
#     context: ./repo/lumira-server
#     dockerfile: packages/admin/Dockerfile
#
# 参照 packages/backend/Dockerfile 的国内服务器适配经验：
# 阿里云 apt 源、npmmirror、hoisted node-linker、Node 堆上限（2C/4G 小机器）。
# =============================================================================

# ---- base：安装全部 workspace 依赖 ----
FROM node:20-slim AS base

# 与 backend Dockerfile 一致：完整安装 build 依赖（整个 workspace 安装会触发
# onnxruntime-node / better-sqlite3 / sharp 等原生模块 install 脚本）：
# - libstdc++6：原生模块运行时依赖
# - python3 + build-essential：better-sqlite3 在 npmmirror 无 ABI 预编译包时回退 node-gyp 编译
RUN sed -i 's|deb.debian.org|mirrors.aliyun.com|g' /etc/apt/sources.list.d/debian.sources || true \
    && sed -i 's|deb.debian.org|mirrors.aliyun.com|g' /etc/apt/sources.list || true \
    && apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl libstdc++6 python3 build-essential \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g pnpm@9 \
    && pnpm config set registry https://registry.npmmirror.com \
    && pnpm config set fetch-retries 5 \
    && pnpm config set fetch-retry-factor 2 \
    && pnpm config set fetch-retry-mintimeout 20000 \
    && pnpm config set fetch-timeout 120000
WORKDIR /app

# next build（webpack/swc）吃内存，限制堆上限避免部署机整机假死
ENV NODE_OPTIONS=--max-old-space-size=2560

# ⚠️ 与 backend Dockerfile 一致，install 阶段整个 workspace 依赖都会执行 postinstall，
# 必须跳过 onnxruntime-node 从 github 下载 CUDA 二进制（国内服务器必然超时失败），
# 否则 pnpm install 失败导致镜像连续构建失败。运行时不需要 CUDA（CPU 推理）。
ENV ONNXRUNTIME_NODE_INSTALL_CUDA=skip
# better-sqlite3 二进制下载指向 npmmirror，404 后回退 node-gyp 源码编译（base 已装工具链）
ENV npm_config_better_sqlite3_binary_host_mirror=https://registry.npmmirror.com/-/binary/better-sqlite3

# 先只拷贝各 workspace 清单，利用 Docker 层缓存（依赖不变时跳过 install）
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/backend/package.json packages/backend/
COPY packages/admin/package.json packages/admin/
COPY packages/shared/package.json packages/shared/

# hoisted 平铺 node_modules：standalone 产物 trace 更干净，运行期 COPY 无符号链接问题
RUN pnpm config set node-linker hoisted && pnpm install --frozen-lockfile

# ---- builder：构建 shared + admin（standalone 产物）----
FROM base AS builder

# /admin 子路径部署的构建期开关（会内联进客户端 bundle，改动必须重新构建镜像）
ARG NEXT_PUBLIC_BASE_PATH=/admin
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH

COPY packages/shared/ packages/shared/
COPY packages/admin/ packages/admin/

RUN pnpm --filter @lumira/shared build
RUN pnpm --filter @lumira/admin build

# ---- runner：仅含 standalone 产物的精简镜像 ----
FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
# Next standalone server 监听配置（compose 内网访问，不映射宿主机端口）
ENV PORT=8888
ENV HOSTNAME=0.0.0.0
# middleware.ts 运行时读取，需与构建期 basePath 保持一致
ENV NEXT_PUBLIC_BASE_PATH=/admin

# standalone 目录自带裁剪后的 node_modules 与 server.js（monorepo 相对结构：
# 产物位于 <standalone>/packages/admin/server.js）
COPY --from=builder /app/packages/admin/.next/standalone/ ./
# 静态资源与运行时构建产物分离，必须手动放入 standalone 对应位置
COPY --from=builder /app/packages/admin/.next/static/ ./packages/admin/.next/static/

EXPOSE 8888
CMD ["node", "packages/admin/server.js"]
