# Task 020: c-mcp-github Scaffold

## Overview
Create the c-mcp-github application scaffold as a SocketCluster client that integrates with GitHub's API.

## Dependencies
- Task 001: Shared utilities
- Task 002: RPC proxy

## Acceptance Criteria
- [ ] New app in apps/c-mcp-github
- [ ] SocketCluster client connection
- [ ] GitHub API client setup
- [ ] Function registration on cserv
- [ ] Heartbeat implementation

## Files to Create

### Application Structure
```
apps/c-mcp-github/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts
│   ├── github/
│   │   ├── client.ts
│   │   └── types.ts
│   └── types/
│       └── socketcluster.d.ts
```

## Implementation Details

### Package Configuration
```json
{
  "name": "@chatmq/c-mcp-github",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "tsc",
    "dev": "tsx watch src/index.ts",
    "start": "node dist/index.js",
    "lint": "eslint src --ext .ts",
    "test": "vitest"
  },
  "dependencies": {
    "@chatmq/shared": "workspace:*",
    "socketcluster-client": "^19.2.7",
    "@octokit/rest": "^20.0.0"
  }
}
```

### Main Entry Point
```typescript
// apps/c-mcp-github/src/index.ts
import socketClusterClient from 'socketcluster-client';
import { Octokit } from '@octokit/rest';
import type { FunctionRegistration } from '@chatmq/shared';

interface GitHubConfig {
  cservHost: string;
  cservPort: number;
  githubToken: string;
  repositories: string[];  // e.g., ['owner/repo']
}

const functions: FunctionRegistration[] = [
  { name: 'github.issues.list', tags: ['mcp', 'github'], permissions: ['authenticated'] },
  { name: 'github.issues.get', tags: ['mcp', 'github'], permissions: ['authenticated'] },
  { name: 'github.issues.create', tags: ['mcp', 'github'], permissions: ['mcp.github.write'] },
  { name: 'github.issues.update', tags: ['mcp', 'github'], permissions: ['mcp.github.write'] },
  { name: 'github.comments.list', tags: ['mcp', 'github'], permissions: ['authenticated'] },
  { name: 'github.comments.add', tags: ['mcp', 'github'], permissions: ['mcp.github.write'] },
  { name: 'github.labels.add', tags: ['mcp', 'github'], permissions: ['mcp.github.admin'] },
  { name: 'github.labels.remove', tags: ['mcp', 'github'], permissions: ['mcp.github.admin'] },
];

async function createClient(config: GitHubConfig) {
  const octokit = new Octokit({ auth: config.githubToken });

  const socket = socketClusterClient.create({
    hostname: config.cservHost,
    port: config.cservPort,
  });

  // Wait for connection and register
  // ... (similar pattern to other clients)

  return { socket, octokit };
}
```

### GitHub Client Wrapper
```typescript
// apps/c-mcp-github/src/github/client.ts
import { Octokit } from '@octokit/rest';

export class GitHubClient {
  constructor(
    private octokit: Octokit,
    private allowedRepos: string[]
  ) {}

  private validateRepo(owner: string, repo: string): void {
    const fullName = `${owner}/${repo}`;
    if (!this.allowedRepos.includes(fullName)) {
      throw new Error(`Repository ${fullName} not in allowed list`);
    }
  }

  async listIssues(owner: string, repo: string, options?: ListIssuesOptions) {
    this.validateRepo(owner, repo);
    return this.octokit.issues.listForRepo({ owner, repo, ...options });
  }

  // ... other methods
}
```

### Environment Variables
```
CSERV_HOST=localhost
CSERV_PORT=8000
GITHUB_TOKEN=ghp_xxxxx
GITHUB_REPOS=owner/repo1,owner/repo2
```

## Unit Tests
- [ ] Client connects to cserv
- [ ] Functions registered correctly
- [ ] Heartbeat sent periodically
- [ ] GitHub client validates repos

**Coverage Target: 80%**

## E2E Tests
- [ ] c-mcp-github appears in MCP server list
- [ ] GitHub tools available via discover

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/c-mcp-github
```

## On Completion
Update `docs/progress.md`:
- Mark task 020 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
