# cserv

SocketCluster server - central message broker and service registry.

## Core Features
- Clients can register and tag functions
- Clients can query by tag to determine available functionality
- Request proxying between clients

## Function Registry
- Register/unregister functions with metadata and tags
- Heartbeat monitoring for connected clients
- Automatic cleanup on client disconnect
- Re-registration support for config changes

## Service Discovery
- Tag-based function lookup
- List available services and their capabilities
- Health status for registered functions
- Only returns functions from online clients

## Client Health Monitoring

### Heartbeat Tracking
- Each client must poll cserv periodically to maintain active state
- cserv tracks last heartbeat timestamp per client
- Configurable heartbeat interval and timeout thresholds

### Online/Offline Detection
- Client marked **online** when:
  - Connected and registered
  - Heartbeat received within timeout threshold
- Client marked **offline** when:
  - Connection lost
  - Heartbeat timeout exceeded
  - Explicit disconnect

### Availability Impact
- **Online clients**: All registered functions are discoverable and callable
- **Offline clients**: Registered functions excluded from:
  - Service discovery queries
  - Function routing
  - Tool listing
- Calls to offline client functions return "service unavailable" error

### Config Update Handling
- Clients can re-register functions at any time
- New registrations replace previous registrations
- Useful when client config changes (e.g., MCP tools added/removed)

## Authentication Middleware
- JWT validation on incoming connections
- JWKS endpoint configuration (Keycloak)
- Role extraction from token claims
- User context extraction and forwarding to destinations

## RBAC Validation
All RPC requests must include user context. cserv validates permissions before routing.

### Request Validation
- Extract user identity and roles from JWT
- Check if user is allowed to call the destination function
- Validate against registered permission requirements
- Return 403 Forbidden if not authorized

### Permission Checking
- Each registered function can specify required permissions
- cserv checks user roles against function requirements
- User context passed through to destination for additional validation
- Custom permissions validated by destination client

## Keycloak Sync
cserv synchronizes permission definitions with Keycloak.

### On Client Registration
- Client registers functions with permission requirements
- cserv syncs new permissions to Keycloak as scopes/attributes
- Keycloak is the source of truth for role definitions

### Standard Roles
- `admin` - Full access, user management, approve privileged calls
- `user` - Standard access, own data only, rate limited

### Custom Permissions
- Clients can register custom permission elements
- Custom permissions synced to Keycloak on registration
- Client responsible for validating custom permissions
- Changes reflected in user tokens on next refresh

## Connection Management
- Client tracking and session management
- Graceful disconnect handling
- Reconnection support
- Client metadata storage (name, version, capabilities)

## Pub/Sub Channels
- Real-time event broadcasting
- Channel subscription management
- Message queue status updates
- Client online/offline notifications
