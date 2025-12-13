# syntax=docker/dockerfile:1

# ============================================
# ChatMQ Server (cserv)
# Central SocketCluster hub for all services
# ============================================

FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
RUN apk add --no-cache libc6-compat

# ============================================
# Dependencies stage
# ============================================
FROM base AS deps

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/cserv/package.json ./apps/cserv/

RUN pnpm install --frozen-lockfile

# ============================================
# Builder stage
# ============================================
FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=deps /app/apps/cserv/node_modules ./apps/cserv/node_modules

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.json ./
COPY packages/shared ./packages/shared
COPY apps/cserv ./apps/cserv

# Build shared package first, then cserv
RUN pnpm --filter @chatmq/shared build && \
    pnpm --filter @chatmq/cserv build

# ============================================
# Production stage
# ============================================
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 chatmq

# Copy built artifacts
COPY --from=builder --chown=chatmq:nodejs /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=chatmq:nodejs /app/packages/shared/package.json ./packages/shared/
COPY --from=builder --chown=chatmq:nodejs /app/apps/cserv/dist ./apps/cserv/dist
COPY --from=builder --chown=chatmq:nodejs /app/apps/cserv/package.json ./apps/cserv/

# Copy production dependencies only
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=deps /app/apps/cserv/node_modules ./apps/cserv/node_modules

USER chatmq

EXPOSE 8000

WORKDIR /app/apps/cserv

CMD ["node", "dist/index.js"]
