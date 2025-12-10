# Features

## Overview

ChatMQ is a distributed messaging and LLM processing system built on SocketCluster. The architecture follows a hub-and-spoke model where `cserv` acts as the central message broker, and specialized client applications connect to provide specific functionality.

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

**Data Flow**: Requests originate from `cwebchat`, route through `cserv` to `cllm` for processing. All data storage goes through `cdata` via `cserv` RPC calls. MCP servers (c-mcp-router, c-mcp-github, etc.) each register independently on `cserv` - there is no hierarchical routing between them.

**Authentication**: Users authenticate via Keycloak. JWT tokens validated against Keycloak's JWKS endpoint. Authenticated users receive role-based permissions for tool access and data retrieval.


## Shared Concepts

### RBAC (Role-Based Access Control)
All requests to cserv must include user context. cserv validates RBAC before routing.

**User Context Requirement**
- Every RPC call includes user context (JWT token)
- cserv extracts user identity and roles from JWT
- cserv validates: is source allowed to execute on destination?
- Context passed through to destination for additional validation

**Role Definitions (Keycloak)**
- `admin` - Full access to all functions, manage users, approve privileged calls, access all data
- `user` - Standard functions, own data only, subject to rate limits

**Permission System**
- Tool-level access control (some tools require elevated privileges)
- Privileged tool calls can be queued for approval by admin accounts
- Roles assignable to both human users and LLM agents
- Clients can register custom permissions (validated client-side)

**RBAC Validation Flow**
```
Source ──[RPC + user context]──► cserv
                                   │
                                   ▼
                            Extract user roles from JWT
                                   │
                                   ▼
                            Check: Is user allowed to
                            call destination function?
                                   │
                    ┌──────────────┴──────────────┐
                    ▼                             ▼
                Allowed                        Denied
                    │                             │
                    ▼                             ▼
            Route to destination          Return 403 Forbidden
            (with user context)
```

### JWT Authentication (Keycloak)
- Users authenticate via Keycloak (OpenID Connect)
- Tokens validated against Keycloak's JWKS endpoint
- Standard roles (`admin`, `user`) defined in Keycloak
- Token claims contain user identity and RBAC permissions
- Anonymous users operate with restricted permissions

**Keycloak Sync**
- On client registration, cserv syncs permission definitions to Keycloak
- Keycloak is the source of truth for role definitions
- Custom permissions registered by clients are synced to Keycloak
- Permission changes reflected in user tokens on next refresh

### SocketCluster Protocol
- Clients register functions with the server using tags
- Functions discoverable via tag-based queries
- RPC-style request/response over WebSocket
- Pub/sub channels for real-time event streaming

### Client Registration & Health
All clients (cllm, cdata, cwebchat, c-mcp-*, etc.) follow this lifecycle:

- **Registration**: On startup, clients connect to cserv and register their functions with tags
- **Heartbeat Polling**: Clients periodically poll cserv to maintain active state
- **Config Updates**: If local configuration changes, client re-registers its functions
- **Offline Detection**: If cserv detects missed heartbeats, client is marked offline
- **Availability**: Only functions from online clients are discoverable and callable

```
Client starts up
    │
    ▼
Connect to cserv
    │
    ▼
Register functions with tags
    │
    ▼
Start heartbeat polling ◄────────┐
    │                            │
    ▼                            │
cserv marks client active        │
    │                            │
    ▼                            │
[Config change?] ──Yes──► Re-register functions
    │                            │
    No                           │
    │                            │
    ▼                            │
Wait polling interval ───────────┘

If heartbeat missed:
    cserv marks client offline
    Registered functions unavailable
```


## Applications

| App | Description | Spec |
|-----|-------------|------|
| cserv | SocketCluster server - central message broker | [apps/cserv.md](apps/cserv.md) |
| cdata | Centralized data layer (Postgres + MongoDB) | [apps/cdata.md](apps/cdata.md) |
| cllm | LLM processing service with BullMQ queues | [apps/cllm.md](apps/cllm.md) |
| cwebchat | NextJS web chat interface | [apps/cwebchat.md](apps/cwebchat.md) |
| c-mcp-github | GitHub MCP integration | [apps/c-mcp-github.md](apps/c-mcp-github.md) |
| c-mcp-router | MCP proxy for external MCP servers | [apps/c-mcp-router.md](apps/c-mcp-router.md) |


## Inter-App Communication Flows

### Data Storage Flow
```
cwebchat needs to save/load data
    │
    ▼
cwebchat ──[RPC: data.*]──► cserv ──► cdata
    │                                    │
    │                                    ▼
    │                              Validate JWT
    │                              Check RBAC
    │                                    │
    │                                    ▼
    │                              MongoDB/Postgres
    │                                    │
    │◄───────────[Result]────────────────┘
```

### Chat Request Flow
```
User types message
    │
    ▼
cwebchat ──[RPC: chat.completions]──► cserv ──► cllm
    │                                              │
    │◄─────────[Stream: tokens]────────────────────┤
    │                                              │
    ▼                                              │
Display streaming response                         │
                                                   │
    (if tool call needed)                          │
                                    ┌──────────────┘
                                    ▼
                    cllm ──[RPC: mcp.*]──► cserv
                                             │
                         ┌───────────────────┼───────────────────┐
                         ▼                   ▼                   ▼
                   c-mcp-router        c-mcp-github         (other MCP)
                   (if online)         (if online)          (if online)
                         │                   │                   │
                         └───────────────────┼───────────────────┘
                                             ▼
                                       Tool result
                                             │
                                             ▼
                                       Back to cllm
                                             │
                                             ▼
                                       Continue generation
```

### MCP Tool Discovery Flow
All MCP servers register independently on cserv. Discovery queries all online MCP clients.

```
cwebchat ──[RPC: mcp.tools.list]──► cserv
                                      │
                    ┌─────────────────┼─────────────────┐
                    ▼                 ▼                 ▼
              c-mcp-router      c-mcp-github      (other MCP)
              (if online)       (if online)       (if online)
                    │                 │                 │
                    ▼                 ▼                 ▼
              Tool schemas      Tool schemas      Tool schemas
                    │                 │                 │
                    └─────────────────┼─────────────────┘
                                      ▼
                              Aggregated list
                              (online clients only)
                                      │
                                      ▼
                              Return to cwebchat
```

### MCP Tool Execution Flow
cserv routes tool calls directly to the appropriate MCP server based on registered functions.

```
cllm receives tool_call from LLM
    │
    ▼
RBAC check (agent permissions)
    │
    ├── Denied ──► Return error to LLM
    │
    ▼ Allowed
cllm ──[RPC: mcp.tool.execute]──► cserv
                                    │
                                    ▼
                              Lookup registered function
                              Check if client online
                                    │
                    ┌───────────────┼───────────────┐
                    ▼               ▼               ▼
              c-mcp-router    c-mcp-github    (other MCP)
              (direct call)   (direct call)   (direct call)
                                    │
                                    ▼
                              Execute tool
                                    │
                                    ▼
                              Return result
                                    │
                                    ▼
                              Back to cllm
                                    │
                                    ▼
                              Inject into LLM context
```

### Authentication Flow
```
User opens cwebchat
    │
    ▼
Redirect to Keycloak login
    │
    ▼
User authenticates
    │
    ▼
Keycloak redirects back with auth code
    │
    ▼
cwebchat exchanges code for JWT
    │
    ▼
JWT stored in session
    │
    ▼
All RPC calls include JWT
    │
    ▼
cserv/cdata validate against Keycloak JWKS
```
