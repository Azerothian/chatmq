// Shared RPC handler registration utility

import type { AGClientSocket } from "socketcluster-client";

import type { RPCRequest, UserContext } from "../types/index.js";

/**
 * Options for registering an RPC handler
 */
export interface HandlerOptions {
  /** Service name for logging (e.g., "cdata", "cllm") */
  serviceName: string;
}

/**
 * Handler function type
 */
export type HandlerFn<TParams, TResult> = (
  params: TParams,
  context: UserContext
) => Promise<TResult>;

/**
 * Standard RPC response format
 */
export interface RPCHandlerResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Register an RPC handler with automatic error handling and logging
 *
 * @example
 * ```ts
 * registerHandler(socket, "data.conversation.create", async (params, context) => {
 *   return await createConversation(params, context);
 * }, { serviceName: "cdata" });
 * ```
 */
export function registerHandler<TParams, TResult>(
  socket: AGClientSocket,
  name: string,
  handler: HandlerFn<TParams, TResult>,
  options: HandlerOptions
): void {
  const { serviceName } = options;

  (async () => {
    for await (const request of socket.procedure(name)) {
      try {
        const { params, context } = request.data as RPCRequest<TParams>;
        const result = await handler(params, context);
        request.end({
          success: true,
          data: result,
        } as RPCHandlerResponse<TResult>);
      } catch (error: unknown) {
        const err = error as Error & { code?: string };
        console.error(`[${serviceName}] Error in ${name}:`, error);
        request.end({
          success: false,
          error: {
            code: err.code || "INTERNAL_SERVER_ERROR",
            message: err.message || "An unexpected error occurred",
          },
        } as RPCHandlerResponse);
      }
    }
  })();
}

/**
 * Register multiple handlers at once
 *
 * @example
 * ```ts
 * registerHandlers(socket, {
 *   "data.conversation.create": createConversation,
 *   "data.conversation.get": getConversation,
 * }, { serviceName: "cdata" });
 * ```
 */
export function registerHandlers<TParams = unknown, TResult = unknown>(
  socket: AGClientSocket,
  handlers: Record<string, HandlerFn<TParams, TResult>>,
  options: HandlerOptions
): void {
  for (const [name, handler] of Object.entries(handlers)) {
    registerHandler(socket, name, handler, options);
  }
}
