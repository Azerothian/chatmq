# ChatMQ Build Plan

## Overview

ChatMQ is a distributed messaging and LLM processing system built on SocketCluster. This document outlines the complete implementation plan for building all features defined in [docs/spec/](../spec/).

## Architecture

```
                         ┌─────────────┐
                         │   cserv     │
                         │ (SC Server) │
                         └──────┬──────┘
        ┌───────────┬──────────┼──────────┬───────────┐
        │           │          │          │           │
 ┌──────┴──────┐ ┌──┴───┐ ┌────┴────┐ ┌───┴────┐ ┌────┴─────┐
 │    cllm     │ │cdata │ │cwebchat │ │c-mcp-  │ │c-mcp-    │
 │ (LLM)       │ │(Data)│ │(Web UI) │ │router  │ │github    │
 └─────────────┘ └──────┘ └─────────┘ └────────┘ └──────────┘
```

## Current State

| App | Status | Description |
|-----|--------|-------------|
| cserv | Skeleton | Basic connection, register/heartbeat/discover stubs |
| cdata | Skeleton | DB connections, function list, no handlers |
| cllm | Skeleton | BullMQ queue, metrics, placeholder worker |
| cwebchat | Skeleton | NextJS shell, TanStack Query provider |
| c-mcp-github | Not Started | - |
| c-mcp-router | Not Started | - |

## Phases

### Phase 1: Core Infrastructure
Foundation components required by all other phases.

| Task | Description | Link |
|------|-------------|------|
| 001 | Shared utilities (logging, errors, types) | [tasks/001-shared-utilities.md](tasks/001-shared-utilities.md) |
| 002 | cserv RPC proxy implementation | [tasks/002-cserv-rpc-proxy.md](tasks/002-cserv-rpc-proxy.md) |
| 003 | cserv JWT authentication | [tasks/003-cserv-jwt-auth.md](tasks/003-cserv-jwt-auth.md) |
| 004 | cserv RBAC validation | [tasks/004-cserv-rbac.md](tasks/004-cserv-rbac.md) |
| 005 | cserv Keycloak sync | [tasks/005-cserv-keycloak-sync.md](tasks/005-cserv-keycloak-sync.md) |

### Phase 2: Data Layer
Persistent storage and CRUD operations.

| Task | Description | Link |
|------|-------------|------|
| 006 | cdata conversation CRUD | [tasks/006-cdata-conversations.md](tasks/006-cdata-conversations.md) |
| 007 | cdata message CRUD | [tasks/007-cdata-messages.md](tasks/007-cdata-messages.md) |
| 008 | cdata user operations | [tasks/008-cdata-users.md](tasks/008-cdata-users.md) |
| 009 | Database migrations setup | [tasks/009-database-migrations.md](tasks/009-database-migrations.md) |
| 010 | cdata unit tests | [tasks/010-cdata-tests.md](tasks/010-cdata-tests.md) |

### Phase 3: LLM Processing
AI chat completions and tool execution.

| Task | Description | Link |
|------|-------------|------|
| 011 | cllm OpenAI integration | [tasks/011-cllm-openai.md](tasks/011-cllm-openai.md) |
| 012 | cllm streaming responses | [tasks/012-cllm-streaming.md](tasks/012-cllm-streaming.md) |
| 013 | cllm MCP tool execution | [tasks/013-cllm-mcp-tools.md](tasks/013-cllm-mcp-tools.md) |
| 014 | cllm error handling & retries | [tasks/014-cllm-error-handling.md](tasks/014-cllm-error-handling.md) |

### Phase 4: Web Interface
User-facing chat application.

| Task | Description | Link |
|------|-------------|------|
| 015 | cwebchat Keycloak auth | [tasks/015-cwebchat-auth.md](tasks/015-cwebchat-auth.md) |
| 016 | cwebchat Socket.io client | [tasks/016-cwebchat-socketio.md](tasks/016-cwebchat-socketio.md) |
| 017 | cwebchat conversation UI | [tasks/017-cwebchat-conversations.md](tasks/017-cwebchat-conversations.md) |
| 018 | cwebchat chat interface | [tasks/018-cwebchat-chat.md](tasks/018-cwebchat-chat.md) |
| 019 | cwebchat real-time metrics | [tasks/019-cwebchat-metrics.md](tasks/019-cwebchat-metrics.md) |

### Phase 5: MCP Integrations
Model Context Protocol tool servers.

| Task | Description | Link |
|------|-------------|------|
| 020 | c-mcp-github scaffold | [tasks/020-mcp-github-scaffold.md](tasks/020-mcp-github-scaffold.md) |
| 021 | c-mcp-github tools implementation | [tasks/021-mcp-github-tools.md](tasks/021-mcp-github-tools.md) |
| 022 | c-mcp-router implementation | [tasks/022-mcp-router.md](tasks/022-mcp-router.md) |

### Phase 6: Testing & CI/CD
End-to-end testing and deployment automation.

| Task | Description | Link |
|------|-------------|------|
| 023 | E2E test infrastructure | [tasks/023-e2e-infrastructure.md](tasks/023-e2e-infrastructure.md) |
| 024 | E2E test suite | [tasks/024-e2e-tests.md](tasks/024-e2e-tests.md) |
| 025 | CI/CD pipeline | [tasks/025-cicd-pipeline.md](tasks/025-cicd-pipeline.md) |

## Testing Strategy

### Unit Tests
- Framework: Vitest
- Coverage requirement: 80% minimum
- Location: `*.test.ts` alongside source files
- Run: `pnpm test`

### E2E Tests
- Framework: Playwright
- Location: `/tests/e2e/`
- Run: `pnpm test:e2e` or `/scripts/e2e-tests.sh`
- Artifacts: Screenshots at `/images/[test name]/`, video on failure

### Regression Checks
After each task completion:
1. Run `pnpm build` - verify compilation
2. Run `pnpm lint` - verify code quality
3. Run `pnpm test` - verify unit tests pass
4. Run dependent app tests if applicable
5. Update [progress.md](../progress.md)

## Progress Tracking

See [docs/progress.md](../progress.md) for current implementation status.

## Dependencies

### External Services
- Redis (SocketCluster broker, BullMQ)
- MongoDB (conversations, messages)
- PostgreSQL (users, RBAC)
- Keycloak (authentication)

### External Endpoints
- OpenAI-compatible API: `http://10.1.3.26:8000/v1/`
- Metrics endpoint: `http://10.1.3.26:8000/metrics`
