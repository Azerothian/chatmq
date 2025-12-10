# c-mcp-router

SocketCluster client - MCP server registry and router.

## Core Features
- SocketCluster client
- Can register existing MCP clients and servers
- Advertise each MCP server individually via cserv

## MCP Server Registration
- Register MCP servers with capabilities and metadata
- Support for both local and remote MCP endpoints
- Dynamic registration/deregistration

## Capability Advertisement
- Publish available tools from each registered MCP server
- Tag-based categorization of tools
- Schema information for tool parameters

## Request Routing
- Route incoming tool requests to appropriate MCP server
- Handle multiple servers providing same tool (load balancing)
- Fallback logic for unavailable servers

## Health Monitoring
- Periodic health checks for registered MCP endpoints
- Automatic deregistration of unhealthy servers
- Status reporting via cserv
