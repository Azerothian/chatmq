import http from "node:http";

import type { ClientInfo, FunctionRegistration, UserContext } from "@chatmq/shared";
import { AuthenticationError, createMetricsServer, Counter, Gauge } from "@chatmq/shared";
import type { AGServer, AGServerSocket } from "socketcluster-server";
import socketClusterServer from "socketcluster-server";

import { initializeJWT, validateTokenOrAnonymous } from "./auth/jwt.js";
import { createKeycloakSyncFromEnv, type KeycloakSync } from "./auth/keycloak-sync.js";
import type { UserContextWithAnonymous } from "./auth/types.js";
import { forwardRPCRequest, setAGServerInstance, type ProxyContext } from "./rpc/proxy.js";

interface ServerConfig {
  port: number;
  metricsPort: number;
  wsEngine?: string;
  jwt?: {
    jwksUri: string;
    issuer: string;
    audience?: string;
    cacheTTL?: number;
  };
}

// Metrics (will be initialized in createServer)
let connectedClients: Gauge;
let registeredFunctions: Gauge;
let rpcRequestsTotal: Counter;
let rpcErrorsTotal: Counter;

// Extend AGServerSocket to include user context
declare module "socketcluster-server" {
  interface AGServerSocket {
    userContext?: UserContextWithAnonymous;
  }
}

// In-memory registry for connected clients and their functions
const clients = new Map<string, ClientInfo>();
const functionRegistry = new Map<string, { clientId: string; registration: FunctionRegistration }>();

// Initialize Keycloak sync if configured (will be set asynchronously)
let keycloakSync: KeycloakSync | null = null;
(async () => {
  try {
    keycloakSync = await createKeycloakSyncFromEnv();
  } catch (error) {
    console.error("[cserv] Failed to initialize Keycloak sync:", error);
  }
})();

// Track server state for health check
let httpServerListening = false;

function createServer(config: ServerConfig): AGServer {
  // Initialize metrics server with health check
  const { registry } = createMetricsServer({
    serviceName: "cserv",
    port: config.metricsPort,
    healthCheck: async () => {
      const onlineClients = Array.from(clients.values()).filter(c => c.online).length;
      const healthy = httpServerListening;
      return {
        healthy,
        details: {
          server: httpServerListening ? "listening" : "not_listening",
          connectedClients: onlineClients,
          registeredFunctions: functionRegistry.size,
        },
      };
    },
  });

  // Initialize metrics
  connectedClients = new Gauge({
    name: "cserv_connected_clients",
    help: "Number of connected clients",
    registers: [registry],
  });

  registeredFunctions = new Gauge({
    name: "cserv_registered_functions",
    help: "Number of registered functions",
    registers: [registry],
  });

  rpcRequestsTotal = new Counter({
    name: "cserv_rpc_requests_total",
    help: "Total RPC requests",
    labelNames: ["method"],
    registers: [registry],
  });

  rpcErrorsTotal = new Counter({
    name: "cserv_rpc_errors_total",
    help: "Total RPC errors",
    labelNames: ["method"],
    registers: [registry],
  });

  const httpServer = http.createServer();
  const agServer = socketClusterServer.attach(httpServer);

  // Initialize JWT validation if configured
  if (config.jwt) {
    initializeJWT({
      jwksUri: config.jwt.jwksUri,
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
      cacheTTL: config.jwt.cacheTTL || 3600,
    });
    console.warn("[cserv] JWT authentication enabled");
  } else {
    console.warn("[cserv] JWT authentication disabled - all connections will be anonymous");
  }

  // Setup AGServer instance for proxy
  const clientSockets = new Map<string, AGServerSocket>();
  setAGServerInstance({ clients: clientSockets });

  // Handle new socket connections
  (async () => {
    for await (const { socket } of agServer.listener("connection")) {
      clientSockets.set(socket.id, socket);

      // Authenticate the socket connection
      try {
        await authenticateSocket(socket, config.jwt !== undefined);
        handleConnection(socket, config);
      } catch (error) {
        console.error(`[cserv] Authentication failed for socket ${socket.id}:`, error);
        // Disconnect the socket with authentication error
        // @ts-expect-error - disconnect exists on AGServerSocket but not in types
        socket.disconnect(4401, "Authentication failed");
      }
    }
  })();

  // Handle socket disconnections
  (async () => {
    for await (const { socket } of agServer.listener("disconnection")) {
      clientSockets.delete(socket.id);
      handleDisconnection(socket);
    }
  })();

  httpServer.listen(config.port, () => {
    httpServerListening = true;
    console.warn(`[cserv] SocketCluster server listening on port ${config.port}`);
  });

  httpServer.on("close", () => {
    httpServerListening = false;
    console.warn("[cserv] HTTP server closed");
  });

  return agServer;
}

/**
 * Authenticate socket connection using JWT token
 */
async function authenticateSocket(socket: AGServerSocket, jwtEnabled: boolean): Promise<void> {
  if (!jwtEnabled) {
    // If JWT is not enabled, create anonymous context for all connections
    const { createAnonymousContext } = await import("./auth/jwt.js");
    socket.userContext = createAnonymousContext();
    return;
  }

  // Extract auth token from handshake (from HTTP upgrade request)
  // @ts-expect-error - socket.request exists on AGServerSocket but not in types
  const authToken = socket.request?.headers?.authorization as string | undefined;

  try {
    // Validate token or create anonymous context
    const userContext = await validateTokenOrAnonymous(authToken);
    socket.userContext = userContext;

    if (userContext.anonymous) {
      console.warn(`[cserv] Anonymous connection accepted: ${socket.id}`);
    } else {
      console.warn(
        `[cserv] Authenticated connection: ${socket.id} (user: ${userContext.userId})`
      );
    }
  } catch (error) {
    // If authentication fails, reject the connection
    throw new AuthenticationError(
      error instanceof Error ? error.message : "Authentication failed"
    );
  }
}

function handleConnection(socket: AGServerSocket, config: ServerConfig): void {
  console.warn(`[cserv] Client connected: ${socket.id}`);
  connectedClients.inc();

  // Handle client registration
  (async () => {
    for await (const request of socket.procedure("register")) {
      try {
        const { name, version, functions } = request.data as {
          name: string;
          version: string;
          functions: FunctionRegistration[];
        };

        const clientInfo: ClientInfo = {
          id: socket.id,
          name,
          version,
          functions,
          online: true,
          lastHeartbeat: new Date(),
        };

        clients.set(socket.id, clientInfo);

        // Register functions in the registry
        for (const fn of functions) {
          functionRegistry.set(fn.name, { clientId: socket.id, registration: fn });
        }

        console.warn(`[cserv] Client registered: ${name} v${version} with ${functions.length} functions`);

        // Update metrics
        registeredFunctions.set(functionRegistry.size);

        // Sync permissions to Keycloak if enabled
        if (keycloakSync) {
          try {
            const permissions = keycloakSync.extractPermissions(functions);
            const syncResult = await keycloakSync.syncPermissions(permissions);

            if (syncResult.created.length > 0) {
              console.warn(`[cserv] Synced ${syncResult.created.length} new permissions to Keycloak`);
            }

            if (syncResult.errors.length > 0) {
              console.error(`[cserv] Keycloak sync errors: ${syncResult.errors.length}`);
            }
          } catch (error) {
            console.error("[cserv] Failed to sync permissions to Keycloak:", error);
            // Don't fail registration if sync fails
          }
        }

        request.end({ success: true });
      } catch (error) {
        request.error(error instanceof Error ? error : new Error(String(error)));
      }
    }
  })();

  // Handle heartbeat
  (async () => {
    for await (const request of socket.procedure("heartbeat")) {
      const client = clients.get(socket.id);
      if (client) {
        client.lastHeartbeat = new Date();
        client.online = true;
      }
      request.end({ success: true, timestamp: new Date().toISOString() });
    }
  })();

  // Handle function discovery
  (async () => {
    for await (const request of socket.procedure("discover")) {
      const { tags } = (request.data as { tags?: string[] }) || {};
      const results: FunctionRegistration[] = [];

      for (const [, { clientId, registration }] of functionRegistry) {
        const client = clients.get(clientId);
        if (!client?.online) continue;

        if (!tags || tags.length === 0 || tags.some((tag) => registration.tags.includes(tag))) {
          results.push(registration);
        }
      }

      request.end({ functions: results });
    }
  })();

  // Handle RPC proxy
  (async () => {
    for await (const request of socket.procedure("rpc")) {
      const { method, params, correlationId, token } = request.data as {
        method: string;
        params: unknown;
        correlationId?: string;
        token?: string; // Allow per-request token for proxy servers
      };

      rpcRequestsTotal.inc({ method });

      try {
        let userContext: UserContext;

        // Check if the caller is a registered service (for service-to-service calls)
        const callerClient = clients.get(socket.id);
        const isCallerService = callerClient?.name !== undefined && callerClient.functions.length > 0;

        // If a token is provided in the request, validate it
        // This allows proxy servers to pass tokens on behalf of users
        if (token && config.jwt) {
          const validatedContext = await validateTokenOrAnonymous(token);
          userContext = {
            userId: validatedContext.userId,
            roles: validatedContext.roles,
            email: validatedContext.email,
            permissions: validatedContext.permissions,
            anonymous: validatedContext.anonymous,
            isService: isCallerService,
          };
        } else {
          // Fall back to socket's authenticated context
          userContext = {
            userId: socket.userContext?.userId || "anonymous",
            roles: socket.userContext?.roles || ["anonymous"],
            email: socket.userContext?.email,
            permissions: socket.userContext?.permissions,
            anonymous: socket.userContext?.anonymous ?? (socket.userContext?.userId === "anonymous"),
            isService: isCallerService,
          };
        }

        const proxyContext: ProxyContext = {
          clients,
          functionRegistry,
          timeout: 30000,
        };

        const response = await forwardRPCRequest(
          { method, params, context: userContext, correlationId },
          socket,
          proxyContext
        );

        request.end(response);
      } catch (error) {
        rpcErrorsTotal.inc({ method });
        request.error(error instanceof Error ? error : new Error(String(error)));
      }
    }
  })();
}

function handleDisconnection(socket: AGServerSocket): void {
  console.warn(`[cserv] Client disconnected: ${socket.id}`);
  connectedClients.dec();

  const client = clients.get(socket.id);
  if (client) {
    client.online = false;

    // Remove functions from registry
    for (const fn of client.functions) {
      const entry = functionRegistry.get(fn.name);
      if (entry?.clientId === socket.id) {
        functionRegistry.delete(fn.name);
      }
    }

    // Update metrics
    registeredFunctions.set(functionRegistry.size);
  }
}

// Main entry point
const port = parseInt(process.env.CSERV_PORT || "8000", 10);
const metricsPort = parseInt(process.env.METRICS_PORT || "9091", 10);

// Configure JWT if environment variables are set
const jwtConfig = process.env.KEYCLOAK_JWKS_URI
  ? {
      jwksUri: process.env.KEYCLOAK_JWKS_URI,
      issuer: process.env.KEYCLOAK_ISSUER || "",
      audience: process.env.KEYCLOAK_AUDIENCE,
      cacheTTL: process.env.JWT_CACHE_TTL ? parseInt(process.env.JWT_CACHE_TTL, 10) : 3600,
    }
  : undefined;

createServer({ port, metricsPort, jwt: jwtConfig });
