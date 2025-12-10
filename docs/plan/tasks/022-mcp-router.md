# Task 022: c-mcp-router Implementation

## Overview
Implement c-mcp-router as a proxy for external MCP servers, allowing integration with third-party MCP tools.

## Dependencies
- Task 001: Shared utilities
- Task 002: RPC proxy

## Acceptance Criteria
- [ ] Register external MCP servers
- [ ] Advertise tools via cserv
- [ ] Route requests to external MCP
- [ ] Health monitoring
- [ ] Dynamic registration/deregistration

## Files to Create

### Application Structure
```
apps/c-mcp-router/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts
│   ├── mcp/
│   │   ├── client.ts
│   │   ├── registry.ts
│   │   └── types.ts
│   ├── handlers/
│   │   ├── tools.ts
│   │   └── health.ts
│   └── types/
│       └── socketcluster.d.ts
```

## Implementation Details

### MCP Server Configuration
```typescript
interface MCPServerConfig {
  name: string;
  endpoint: string;       // stdio:// or http://
  type: 'stdio' | 'http';
  command?: string;       // For stdio servers
  args?: string[];
  healthCheckInterval: number;
}

interface MCPRouterConfig {
  cservHost: string;
  cservPort: number;
  servers: MCPServerConfig[];
}
```

### MCP Client
```typescript
// apps/c-mcp-router/src/mcp/client.ts
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export class MCPClient {
  private client: Client;
  private tools: Tool[] = [];

  constructor(private config: MCPServerConfig) {
    this.client = new Client({ name: 'chatmq-router', version: '1.0.0' });
  }

  async connect(): Promise<void> {
    if (this.config.type === 'stdio') {
      const transport = new StdioClientTransport({
        command: this.config.command!,
        args: this.config.args,
      });
      await this.client.connect(transport);
    }
    // Fetch available tools
    const { tools } = await this.client.listTools();
    this.tools = tools;
  }

  getTools(): Tool[] {
    return this.tools;
  }

  async executeTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    return this.client.callTool({ name, arguments: args });
  }

  async disconnect(): Promise<void> {
    await this.client.close();
  }
}
```

### MCP Registry
```typescript
// apps/c-mcp-router/src/mcp/registry.ts
export class MCPRegistry {
  private clients = new Map<string, MCPClient>();
  private healthStatus = new Map<string, boolean>();

  async register(config: MCPServerConfig): Promise<void> {
    const client = new MCPClient(config);
    await client.connect();
    this.clients.set(config.name, client);
    this.healthStatus.set(config.name, true);
    this.startHealthCheck(config);
  }

  async deregister(name: string): Promise<void> {
    const client = this.clients.get(name);
    if (client) {
      await client.disconnect();
      this.clients.delete(name);
      this.healthStatus.delete(name);
    }
  }

  getAllTools(): FunctionRegistration[] {
    const tools: FunctionRegistration[] = [];
    for (const [serverName, client] of this.clients) {
      if (!this.healthStatus.get(serverName)) continue;
      for (const tool of client.getTools()) {
        tools.push({
          name: `mcp.${serverName}.${tool.name}`,
          tags: ['mcp', serverName],
          permissions: ['mcp.execute'],
          description: tool.description,
        });
      }
    }
    return tools;
  }

  async executeTool(fullName: string, args: Record<string, unknown>): Promise<unknown> {
    // Parse: mcp.{serverName}.{toolName}
    const [, serverName, ...toolParts] = fullName.split('.');
    const toolName = toolParts.join('.');
    const client = this.clients.get(serverName);
    if (!client || !this.healthStatus.get(serverName)) {
      throw new Error(`MCP server ${serverName} unavailable`);
    }
    return client.executeTool(toolName, args);
  }

  private startHealthCheck(config: MCPServerConfig): void {
    setInterval(async () => {
      try {
        const client = this.clients.get(config.name);
        if (client) {
          await client.executeTool('ping', {}); // Or any health check
          this.healthStatus.set(config.name, true);
        }
      } catch {
        this.healthStatus.set(config.name, false);
      }
    }, config.healthCheckInterval);
  }
}
```

### Main Entry
```typescript
// apps/c-mcp-router/src/index.ts
async function createClient(config: MCPRouterConfig) {
  const registry = new MCPRegistry();

  // Register configured MCP servers
  for (const serverConfig of config.servers) {
    try {
      await registry.register(serverConfig);
      console.warn(`[c-mcp-router] Registered MCP server: ${serverConfig.name}`);
    } catch (error) {
      console.error(`[c-mcp-router] Failed to register ${serverConfig.name}:`, error);
    }
  }

  // Connect to cserv
  const socket = socketClusterClient.create({
    hostname: config.cservHost,
    port: config.cservPort,
  });

  // Register all tools from all MCP servers
  const tools = registry.getAllTools();
  await socket.invoke('register', {
    name: 'c-mcp-router',
    version: '0.0.1',
    functions: tools,
  });

  // Handle tool execution requests
  for (const tool of tools) {
    (async () => {
      for await (const request of socket.procedure(tool.name)) {
        try {
          const result = await registry.executeTool(tool.name, request.data.params);
          request.end({ success: true, data: result });
        } catch (error) {
          request.error(formatError(error));
        }
      }
    })();
  }
}
```

## Unit Tests
- [ ] MCP client connects to stdio server
- [ ] Registry tracks multiple servers
- [ ] Tools aggregated from all servers
- [ ] Health check updates status
- [ ] Unhealthy server excluded from tools
- [ ] Tool execution routed correctly

**Coverage Target: 80%**

## E2E Tests
- [ ] External MCP tools appear in discover
- [ ] Tool execution works end-to-end
- [ ] Unhealthy server tools unavailable

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/c-mcp-router
```

## On Completion
Update `docs/progress.md`:
- Mark task 022 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
