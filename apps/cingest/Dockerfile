# syntax=docker/dockerfile:1

# ============================================
# ChatMQ Ingest Service (cingest)
# Handles document ingestion and processing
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
COPY apps/cingest/package.json ./apps/cingest/

RUN pnpm install --frozen-lockfile

# ============================================
# Builder stage
# ============================================
FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=deps /app/apps/cingest/node_modules ./apps/cingest/node_modules

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.json ./
COPY packages/shared ./packages/shared
COPY apps/cingest ./apps/cingest

# Build shared package first, then cingest
RUN pnpm --filter @chatmq/shared build && \
    pnpm --filter @chatmq/cingest build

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
COPY --from=builder --chown=chatmq:nodejs /app/apps/cingest/dist ./apps/cingest/dist
COPY --from=builder --chown=chatmq:nodejs /app/apps/cingest/package.json ./apps/cingest/

# Copy production dependencies only
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=deps /app/apps/cingest/node_modules ./apps/cingest/node_modules

USER chatmq

EXPOSE 8003

WORKDIR /app/apps/cingest

CMD ["node", "dist/index.js"]
