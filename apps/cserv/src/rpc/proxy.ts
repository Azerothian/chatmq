import { randomUUID } from "node:crypto";

import {
  createLogger,
  NotFoundError,
  ServiceUnavailableError,
  type ClientInfo,
  type FunctionRegistration,
  type RPCRequest,
  type RPCResponse,
} from "@chatmq/shared";
import type { AGServerSocket } from "socketcluster-server";

import { validateAuthorization } from "../auth/rbac.js";

const logger = createLogger("cserv:rpc-proxy");

export interface ProxyContext {
  clients: Map<string, ClientInfo>;
  functionRegistry: Map<string, { clientId: string; registration: FunctionRegistration }>;
  timeout?: number;
}

export interface ProxyRequest {
  method: string;
  params: unknown;
  context: {
    userId: string;
    roles: string[];
    email?: string;
  };
  correlationId?: string;
}

/**
 * Forwards RPC request to the target client that registered the function
 * @param request - The RPC request to forward
 * @param callingSocket - The socket of the client making the request
 * @param proxyContext - Context containing client and function registries
 * @returns The response from the target client
 */
export async function forwardRPCRequest(
  request: ProxyRequest,
  callingSocket: AGServerSocket,
  proxyContext: ProxyContext
): Promise<RPCResponse> {
  const { method, params, context } = request;
  const correlationId = request.correlationId || randomUUID();
  const timeout = proxyContext.timeout || 30000; // 30 seconds default timeout

  const requestLogger = logger.child({
    correlationId,
    method,
    callerId: callingSocket.id,
    userId: context.userId,
  });

  requestLogger.info("RPC request received", { method });

  // Look up the function in the registry
  const fnEntry = proxyContext.functionRegistry.get(method);
  if (!fnEntry) {
    requestLogger.warn("Function not found", { method });
    throw new NotFoundError(`Function not found: ${method}`, { method });
  }

  // Check if target client is online
  const targetClient = proxyContext.clients.get(fnEntry.clientId);
  if (!targetClient?.online) {
    requestLogger.warn("Target client offline", {
      targetClientId: fnEntry.clientId,
      method,
    });
    throw new ServiceUnavailableError(`Service unavailable: ${method}`, {
      method,
      targetClientId: fnEntry.clientId,
    });
  }

  // Validate user authorization (RBAC check)
  try {
    validateAuthorization(context, fnEntry.registration);
    requestLogger.info("Authorization check passed", {
      userId: context.userId,
      roles: context.roles,
      function: method,
    });
  } catch (error) {
    requestLogger.warn("Authorization check failed", {
      userId: context.userId,
      roles: context.roles,
      function: method,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error; // Re-throw the AuthorizationError
  }

  // Get the target client socket
  const targetSocket = getClientSocket(fnEntry.clientId);
  if (!targetSocket) {
    requestLogger.warn("Target client socket not found", {
      targetClientId: fnEntry.clientId,
    });
    throw new ServiceUnavailableError(`Service unavailable: ${method}`, {
      method,
      targetClientId: fnEntry.clientId,
    });
  }

  requestLogger.info("Forwarding request to target client", {
    targetClientId: fnEntry.clientId,
    targetClientName: targetClient.name,
  });

  try {
    // Forward request to target client
    const rpcRequest: RPCRequest = {
      method,
      params,
      context,
      correlationId,
    };

    const response = await invokeWithTimeout<RPCResponse>(
      targetSocket,
      method,
      rpcRequest,
      timeout
    );

    requestLogger.info("RPC request completed successfully", {
      success: response.success,
    });

    return response;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    requestLogger.error("RPC request failed", error instanceof Error ? error : undefined, {
      errorMessage,
    });

    // Return error response
    return {
      success: false,
      error: {
        code: (error as { code?: string }).code || "RPC_ERROR",
        message: errorMessage,
      },
    };
  }
}

/**
 * Get the socket for a client ID
 * Note: This uses the global agServer instance which must be set
 */
let agServerInstance: { clients: Map<string, AGServerSocket> } | null = null;

export function setAGServerInstance(instance: { clients: Map<string, AGServerSocket> }): void {
  agServerInstance = instance;
}

function getClientSocket(clientId: string): AGServerSocket | undefined {
  return agServerInstance?.clients.get(clientId);
}

/**
 * Invoke a procedure on a socket with timeout
 */
async function invokeWithTimeout<T>(
  socket: AGServerSocket,
  procedureName: string,
  data: unknown,
  timeout: number
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error(`Request timeout after ${timeout}ms`));
    }, timeout);

    socket
      .invoke(procedureName, data)
      .then((response) => {
        clearTimeout(timeoutId);
        resolve(response as T);
      })
      .catch((error) => {
        clearTimeout(timeoutId);
        reject(error);
      });
  });
}
