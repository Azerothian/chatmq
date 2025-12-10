# Model Context Protocol (MCP) API Reference for TypeScript Integration

This document provides a comprehensive reference for integrating the Model Context Protocol (MCP) into TypeScript projects. MCP is an open protocol that enables seamless integration between LLM applications and external data sources and tools.

## Table of Contents

- [Getting Started](#getting-started)
- [Core Concepts](#core-concepts)
- [Server API](#server-api)
- [Client API](#client-api)
- [Tools](#tools)
- [Resources](#resources)
- [Prompts](#prompts)
- [Transports](#transports)
- [Advanced Features](#advanced-features)
- [Security](#security)
- [Best Practices](#best-practices)

---

## Getting Started

### Installation

```bash
npm install @modelcontextprotocol/sdk zod
```

The SDK requires Zod as a peer dependency for schema validation. It's compatible with Zod v3.25 or later.

### Basic Server Setup

```typescript
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import express from 'express';

// Create the MCP server
const server = new McpServer({
  name: 'my-mcp-server',
  version: '1.0.0',
});

// Register a simple tool
server.registerTool('greet', {
  description: 'Greet a user by name',
  inputSchema: {
    name: z.string().describe('The name to greet'),
  },
}, async ({ name }) => ({
  content: [{ type: 'text', text: `Hello, ${name}!` }],
}));

// Create Express app with transport
const app = express();
const transport = new StreamableHTTPServerTransport({
  sessionIdGenerator: () => crypto.randomUUID(),
});

app.use('/mcp', transport.requestHandler());
transport.connect(server);

app.listen(3000, () => {
  console.log('MCP server running on port 3000');
});
```

### Basic Client Setup

```typescript
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

// Create the client
const client = new Client({
  name: 'my-mcp-client',
  version: '1.0.0',
});

// Connect to server
const transport = new StreamableHTTPClientTransport(
  new URL('http://localhost:3000/mcp')
);
await client.connect(transport);

// List available tools
const tools = await client.listTools();
console.log('Available tools:', tools);

// Call a tool
const result = await client.callTool('greet', { name: 'World' });
console.log('Result:', result);

// Disconnect when done
await client.close();
```

---

## Core Concepts

### Architecture

MCP defines three main participants:

| Component | Role |
|-----------|------|
| **Host** | LLM application that initiates connections |
| **Client** | Connector within the host application |
| **Server** | Service providing context and capabilities |

```
Host (LLM Application)
    └── Client (Connector)
            └── Server (MCP Service)
```

### Protocol Foundation

- **Message Format**: JSON-RPC 2.0
- **Connection Type**: Stateful connections
- **Capability Negotiation**: Occurs during initialization

### Server Capabilities

| Capability | Description |
|------------|-------------|
| **Tools** | Functions the LLM can invoke |
| **Resources** | Read-only data exposed to clients |
| **Prompts** | Reusable message templates |

### Client Capabilities

| Capability | Description |
|------------|-------------|
| **Sampling** | Servers request LLM completions from clients |
| **Roots** | Query filesystem/URI boundaries |
| **Elicitation** | Request additional user information |

---

## Server API

### McpServer

The main server class for handling MCP protocol.

```typescript
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

const server = new McpServer({
  name: string;           // Server name
  version: string;        // Server version
  capabilities?: {
    tools?: boolean;      // Enable tools capability
    resources?: boolean;  // Enable resources capability
    prompts?: boolean;    // Enable prompts capability
    sampling?: boolean;   // Enable sampling capability
  };
});
```

### Server Methods

```typescript
// Register a tool
server.registerTool(
  name: string,
  definition: ToolDefinition,
  handler: ToolHandler
): void;

// Register a resource
server.registerResource(
  name: string,
  uri: string,
  definition: ResourceDefinition,
  handler: ResourceHandler
): void;

// Register a prompt
server.registerPrompt(
  name: string,
  definition: PromptDefinition,
  handler: PromptHandler
): void;

// Connect to transport
server.connect(transport: Transport): Promise<void>;

// Close server
server.close(): Promise<void>;
```

### Express Integration

```typescript
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';

// Create Express app with automatic DNS rebinding protection
const app = createMcpExpressApp({
  host: 'localhost',  // Validates Host header
});

// Or use middleware manually
import { hostHeaderValidation } from '@modelcontextprotocol/sdk/server/express.js';

const app = express();
app.use(hostHeaderValidation({ allowedHosts: ['localhost', 'example.com'] }));
```

---

## Client API

### Client Class

High-level client for connecting to MCP servers.

```typescript
import { Client } from '@modelcontextprotocol/sdk/client/index.js';

const client = new Client({
  name: string;           // Client name
  version: string;        // Client version
  capabilities?: {
    sampling?: boolean;   // Support sampling requests
    roots?: boolean;      // Support roots queries
  };
});
```

### Client Methods

```typescript
// Connect to server
await client.connect(transport: Transport): Promise<void>;

// Tool operations
await client.listTools(): Promise<Tool[]>;
await client.callTool(name: string, args: object): Promise<ToolResult>;

// Resource operations
await client.listResources(): Promise<Resource[]>;
await client.readResource(uri: string): Promise<ResourceContent>;

// Prompt operations
await client.listPrompts(): Promise<Prompt[]>;
await client.getPrompt(name: string, args?: object): Promise<PromptMessages>;

// Completions (for autocomplete)
await client.complete(ref: CompletionRef, argument: object): Promise<Completion>;

// Close connection
await client.close(): Promise<void>;
```

### Transport Fallback Pattern

For compatibility with older servers:

```typescript
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';

async function connectWithFallback(url: string): Promise<Client> {
  const client = new Client({ name: 'my-client', version: '1.0.0' });

  try {
    // Try Streamable HTTP first (recommended)
    const transport = new StreamableHTTPClientTransport(new URL(url));
    await client.connect(transport);
    return client;
  } catch (error) {
    // Fall back to SSE for older servers
    const sseTransport = new SSEClientTransport(new URL(url));
    await client.connect(sseTransport);
    return client;
  }
}
```

---

## Tools

Tools let LLMs invoke functions on your server for computation, side effects, or network calls.

### Tool Definition

```typescript
interface ToolDefinition {
  title?: string;                    // Human-readable title
  description?: string;              // Tool description for LLM
  inputSchema: ZodSchema;            // Input parameters (Zod schema)
  outputSchema?: ZodSchema;          // Output schema (optional)
  annotations?: ToolAnnotations;     // Additional metadata
}

interface ToolAnnotations {
  audience?: ('user' | 'assistant')[];  // Who sees results
  destructive?: boolean;                 // Has side effects
  idempotent?: boolean;                  // Safe to retry
  openWorldHint?: boolean;               // May access external resources
}
```

### Registering Tools

```typescript
import { z } from 'zod';

// Simple tool
server.registerTool('add', {
  description: 'Add two numbers',
  inputSchema: {
    a: z.number().describe('First number'),
    b: z.number().describe('Second number'),
  },
  outputSchema: {
    result: z.number(),
  },
}, async ({ a, b }) => ({
  content: [{ type: 'text', text: String(a + b) }],
}));

// Tool with complex input
server.registerTool('search', {
  title: 'Web Search',
  description: 'Search the web for information',
  inputSchema: {
    query: z.string().describe('Search query'),
    limit: z.number().optional().default(10).describe('Max results'),
  },
  annotations: {
    openWorldHint: true,
  },
}, async ({ query, limit }) => {
  const results = await performSearch(query, limit);
  return {
    content: [{ type: 'text', text: JSON.stringify(results) }],
  };
});

// Tool returning structured data
server.registerTool('get-weather', {
  description: 'Get current weather for a location',
  inputSchema: {
    city: z.string(),
    units: z.enum(['celsius', 'fahrenheit']).optional().default('celsius'),
  },
}, async ({ city, units }) => {
  const weather = await fetchWeather(city, units);
  return {
    content: [
      { type: 'text', text: `Weather in ${city}: ${weather.temp}°` },
    ],
    structuredContent: weather,  // Optional structured data
  };
});
```

### Tool Response Types

```typescript
interface ToolResult {
  content: ContentItem[];
  structuredContent?: any;           // Structured data
  isError?: boolean;                 // Indicates error
}

type ContentItem =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string }
  | { type: 'resource_link'; uri: string; name?: string };
```

### Resource Links in Tools

Tools can reference large data via resource links:

```typescript
server.registerTool('generate-report', {
  description: 'Generate a report',
  inputSchema: { type: z.string() },
}, async ({ type }) => {
  const reportId = await generateReport(type);

  return {
    content: [
      { type: 'text', text: 'Report generated successfully' },
      {
        type: 'resource_link',
        uri: `report://${reportId}`,
        name: `${type}-report.pdf`,
      },
    ],
  };
});
```

---

## Resources

Resources expose read-only data to clients.

### Resource Definition

```typescript
interface ResourceDefinition {
  title?: string;                    // Human-readable title
  description?: string;              // Resource description
  mimeType?: string;                 // Content MIME type
}
```

### Static Resources

```typescript
// Register a static resource
server.registerResource(
  'config',
  'config://app',
  {
    title: 'Application Configuration',
    description: 'Current application settings',
    mimeType: 'application/json',
  },
  async (uri) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: 'application/json',
        text: JSON.stringify(getConfig()),
      },
    ],
  })
);
```

### Dynamic Resources with Templates

```typescript
import { ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';

// Register a resource template with URI parameters
server.registerResourceTemplate(
  new ResourceTemplate('user://{userId}', {
    title: 'User Profile',
    description: 'User profile by ID',
  }),
  async (uri, { userId }) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: 'application/json',
        text: JSON.stringify(await getUser(userId)),
      },
    ],
  })
);

// With completion support for parameters
server.registerResourceTemplate(
  new ResourceTemplate('file://{path}', {
    title: 'File Contents',
  }),
  async (uri, { path }) => ({
    contents: [
      {
        uri: uri.href,
        text: await readFile(path),
      },
    ],
  }),
  {
    // Provide completions for the 'path' parameter
    path: async (partial) => {
      const files = await listFiles(partial);
      return files.map(f => ({ value: f }));
    },
  }
);
```

### Resource Content Types

```typescript
interface ResourceContent {
  contents: ResourceItem[];
}

interface ResourceItem {
  uri: string;
  mimeType?: string;
  text?: string;                     // Text content
  blob?: string;                     // Base64-encoded binary
}
```

---

## Prompts

Prompts are reusable templates for consistent model interactions.

### Prompt Definition

```typescript
interface PromptDefinition {
  title?: string;                    // Human-readable title
  description?: string;              // Prompt description
  argsSchema?: ZodSchema;            // Prompt arguments
}
```

### Registering Prompts

```typescript
// Simple prompt without arguments
server.registerPrompt('explain-code', {
  title: 'Explain Code',
  description: 'Explain what a piece of code does',
}, () => ({
  messages: [
    {
      role: 'user',
      content: {
        type: 'text',
        text: 'Please explain the following code in simple terms.',
      },
    },
  ],
}));

// Prompt with arguments
server.registerPrompt('review-code', {
  title: 'Code Review',
  description: 'Review code for best practices and potential issues',
  argsSchema: {
    code: z.string().describe('The code to review'),
    language: z.string().optional().describe('Programming language'),
    focus: z.enum(['security', 'performance', 'style', 'all']).optional(),
  },
}, ({ code, language, focus }) => ({
  messages: [
    {
      role: 'user',
      content: {
        type: 'text',
        text: `Please review this ${language || ''} code${
          focus ? ` focusing on ${focus}` : ''
        }:\n\n\`\`\`${language || ''}\n${code}\n\`\`\``,
      },
    },
  ],
}));

// Prompt with embedded resources
server.registerPrompt('analyze-file', {
  title: 'Analyze File',
  argsSchema: {
    filePath: z.string(),
  },
}, async ({ filePath }) => ({
  messages: [
    {
      role: 'user',
      content: {
        type: 'resource',
        resource: {
          uri: `file://${filePath}`,
          mimeType: 'text/plain',
          text: await readFile(filePath),
        },
      },
    },
    {
      role: 'user',
      content: {
        type: 'text',
        text: 'Please analyze this file and provide insights.',
      },
    },
  ],
}));
```

### Prompt Response

```typescript
interface PromptResponse {
  messages: PromptMessage[];
  description?: string;
}

interface PromptMessage {
  role: 'user' | 'assistant';
  content: PromptContent;
}

type PromptContent =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string }
  | { type: 'resource'; resource: EmbeddedResource };
```

---

## Transports

### Streamable HTTP (Recommended)

For remote servers over HTTP:

```typescript
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

// Server
const transport = new StreamableHTTPServerTransport({
  sessionIdGenerator: () => crypto.randomUUID(),
  sse: true,                         // Enable SSE for notifications
});

// Client
const transport = new StreamableHTTPClientTransport(
  new URL('http://localhost:3000/mcp'),
  {
    requestInit: {
      headers: { 'Authorization': 'Bearer token' },
    },
  }
);
```

### Stdio (Local Integrations)

For local process communication:

```typescript
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

// Server (spawned process)
const transport = new StdioServerTransport();
await server.connect(transport);

// Client (spawning a process)
const transport = new StdioClientTransport({
  command: 'node',
  args: ['./mcp-server.js'],
});
await client.connect(transport);
```

### HTTP + SSE (Legacy)

For backwards compatibility with older clients:

```typescript
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';

// Server
const transport = new SSEServerTransport('/mcp', response);

// Client
const transport = new SSEClientTransport(new URL('http://localhost:3000/mcp'));
```

---

## Advanced Features

### Sampling

Servers can request LLM completions from clients:

```typescript
// Server: Request sampling in a tool
server.registerTool('summarize', {
  description: 'Summarize text using the LLM',
  inputSchema: { text: z.string() },
}, async ({ text }, { server }) => {
  // Request the client to run an LLM completion
  const result = await server.server.createMessage({
    messages: [
      {
        role: 'user',
        content: { type: 'text', text: `Summarize: ${text}` },
      },
    ],
    maxTokens: 500,
  });

  return {
    content: [{ type: 'text', text: result.content.text }],
  };
});

// Client: Enable sampling capability
const client = new Client({
  name: 'my-client',
  version: '1.0.0',
  capabilities: {
    sampling: true,
  },
});

// Handle sampling requests
client.onSamplingRequest(async (request) => {
  const response = await myLlm.complete(request.messages);
  return {
    role: 'assistant',
    content: { type: 'text', text: response },
  };
});
```

### Form Elicitation

Request structured input from users:

```typescript
server.registerTool('configure', {
  description: 'Configure settings',
  inputSchema: {},
}, async (_, { server }) => {
  // Request form input from user
  const result = await server.elicitInput({
    message: 'Please configure your settings:',
    schema: {
      theme: z.enum(['light', 'dark']),
      language: z.string(),
      notifications: z.boolean(),
    },
  });

  if (result.action === 'submit') {
    await saveSettings(result.data);
    return {
      content: [{ type: 'text', text: 'Settings saved!' }],
    };
  }

  return {
    content: [{ type: 'text', text: 'Configuration cancelled.' }],
  };
});
```

### URL Elicitation

For secure browser-based flows (OAuth, payments):

```typescript
server.registerTool('connect-service', {
  description: 'Connect to external service',
  inputSchema: {},
}, async (_, { server }) => {
  // Direct user to OAuth flow
  const result = await server.elicitUrl({
    message: 'Please authorize access:',
    url: 'https://oauth.example.com/authorize?...',
  });

  if (result.completed) {
    return {
      content: [{ type: 'text', text: 'Successfully connected!' }],
    };
  }

  return {
    content: [{ type: 'text', text: 'Authorization cancelled.' }],
  };
});
```

### Tasks (Experimental)

For long-running operations:

```typescript
import { TaskStore } from '@modelcontextprotocol/sdk/server/tasks.js';

// Server: Register task-capable tool
const taskStore = new TaskStore();

server.registerTool('long-process', {
  description: 'Start a long-running process',
  inputSchema: { data: z.string() },
  taskCapable: true,
}, async ({ data }, { taskId, updateProgress }) => {
  for (let i = 0; i <= 100; i += 10) {
    await doWork();
    await updateProgress(i / 100);
  }

  return {
    content: [{ type: 'text', text: 'Process complete!' }],
  };
}, { taskStore });

// Client: Handle tasks
const stream = client.callToolStream('long-process', { data: 'input' });

for await (const event of stream) {
  if (event.type === 'progress') {
    console.log(`Progress: ${event.progress * 100}%`);
  } else if (event.type === 'result') {
    console.log('Result:', event.result);
  }
}

// Or poll later
const task = await client.getTask(taskId);
const result = await client.getTaskResult(taskId);
```

---

## Security

### Key Principles

1. **User Consent**: Explicit consent for all data access
2. **Data Privacy**: No transmission without consent
3. **Tool Safety**: User approval before invocation
4. **LLM Controls**: User control over sampling

### DNS Rebinding Protection

```typescript
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';

// Automatic protection for localhost
const app = createMcpExpressApp({
  host: 'localhost',
});

// Custom host validation
import { hostHeaderValidation } from '@modelcontextprotocol/sdk/server/express.js';

app.use(hostHeaderValidation({
  allowedHosts: ['api.example.com', 'localhost:3000'],
}));
```

### OAuth Authentication

```typescript
import {
  ClientCredentialsProvider,
  PrivateKeyJwtProvider,
} from '@modelcontextprotocol/sdk/client/auth.js';

// Client credentials flow
const authProvider = new ClientCredentialsProvider({
  clientId: 'my-client',
  clientSecret: process.env.CLIENT_SECRET,
  tokenEndpoint: 'https://auth.example.com/token',
});

const transport = new StreamableHTTPClientTransport(
  new URL('http://localhost:3000/mcp'),
  { authProvider }
);

// Private key JWT
const authProvider = new PrivateKeyJwtProvider({
  clientId: 'my-client',
  privateKey: privateKeyPem,
  tokenEndpoint: 'https://auth.example.com/token',
});
```

---

## Best Practices

### Server Development

```typescript
// 1. Use descriptive names and documentation
server.registerTool('send-email', {
  title: 'Send Email',
  description: 'Send an email to specified recipients',
  inputSchema: {
    to: z.array(z.string().email()).describe('Recipient email addresses'),
    subject: z.string().max(200).describe('Email subject line'),
    body: z.string().describe('Email body content'),
  },
  annotations: {
    destructive: true,  // Has side effects
    audience: ['user'], // Show results to user
  },
}, handler);

// 2. Handle errors gracefully
server.registerTool('fetch-data', {
  description: 'Fetch data from API',
  inputSchema: { url: z.string().url() },
}, async ({ url }) => {
  try {
    const data = await fetch(url).then(r => r.json());
    return {
      content: [{ type: 'text', text: JSON.stringify(data) }],
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `Error: ${error.message}` }],
      isError: true,
    };
  }
});

// 3. Use resource links for large data
server.registerTool('generate-file', {
  description: 'Generate a large file',
  inputSchema: { type: z.string() },
}, async ({ type }) => {
  const fileId = await generateLargeFile(type);

  return {
    content: [
      { type: 'text', text: 'File generated' },
      { type: 'resource_link', uri: `file://${fileId}` },
    ],
  };
});
```

### Client Development

```typescript
// 1. Implement fallback for transport compatibility
async function createClient(serverUrl: string): Promise<Client> {
  const client = new Client({ name: 'app', version: '1.0.0' });

  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(serverUrl)));
  } catch {
    await client.connect(new SSEClientTransport(new URL(serverUrl)));
  }

  return client;
}

// 2. Handle tool results appropriately
const result = await client.callTool('search', { query: 'test' });

for (const item of result.content) {
  if (item.type === 'text') {
    console.log('Text:', item.text);
  } else if (item.type === 'resource_link') {
    const resource = await client.readResource(item.uri);
    console.log('Resource:', resource);
  }
}

// 3. Always close connections
try {
  // ... use client
} finally {
  await client.close();
}
```

---

## Resources

- [Official TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [MCP Specification](https://modelcontextprotocol.io/specification/2025-06-18)
- [npm Package](https://www.npmjs.com/package/@modelcontextprotocol/sdk)
- [Anthropic MCP Announcement](https://www.anthropic.com/news/model-context-protocol)
