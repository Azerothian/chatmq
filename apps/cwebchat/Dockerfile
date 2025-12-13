# syntax=docker/dockerfile:1

# ============================================
# ChatMQ Web Chat (cwebchat)
# Next.js frontend with Socket.io server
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
COPY apps/cwebchat/package.json ./apps/cwebchat/

RUN pnpm install --frozen-lockfile

# ============================================
# Builder stage
# ============================================
FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=deps /app/apps/cwebchat/node_modules ./apps/cwebchat/node_modules

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.json ./
COPY packages/shared ./packages/shared
COPY apps/cwebchat ./apps/cwebchat

# Build shared package first
RUN pnpm --filter @chatmq/shared build

# Build Next.js app with standalone output
ENV NEXT_TELEMETRY_DISABLED=1
ENV DOCKER_BUILD=true
RUN pnpm --filter @chatmq/cwebchat build

# Build custom server - install esbuild and bundle
RUN npm install -g esbuild && \
    cd apps/cwebchat && \
    mkdir -p dist && \
    esbuild server.ts --bundle --platform=node --target=node22 --outfile=dist/server.js --external:next --external:socket.io --external:socketcluster-client --format=esm

# ============================================
# Production stage
# ============================================
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 chatmq

# Copy shared package
COPY --from=builder --chown=chatmq:nodejs /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=chatmq:nodejs /app/packages/shared/package.json ./packages/shared/

# Copy Next.js standalone build
COPY --from=builder --chown=chatmq:nodejs /app/apps/cwebchat/.next/standalone ./
COPY --from=builder --chown=chatmq:nodejs /app/apps/cwebchat/.next/static ./apps/cwebchat/.next/static

# Copy custom server
COPY --from=builder --chown=chatmq:nodejs /app/apps/cwebchat/dist/server.js ./apps/cwebchat/dist/

# Copy production dependencies for shared package
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules

USER chatmq

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

WORKDIR /app/apps/cwebchat

CMD ["node", "dist/server.js"]
