declare module "socketcluster-server" {
  import type { Server as HttpServer } from "http";

  export interface AGServerOptions {
    httpServer?: HttpServer;
    wsEngine?: string;
    authKey?: string;
  }

  export interface AGServerSocket {
    id: string;
    authToken?: unknown;
    procedure(name: string): AsyncIterable<{
      data: unknown;
      end: (data: unknown) => void;
      error: (error: Error) => void;
    }>;
    transmit(event: string, data: unknown): void;
    invoke(event: string, data: unknown): Promise<unknown>;
    listener(event: string): AsyncIterable<unknown>;
  }

  export interface AGServer {
    listener(event: "connection"): AsyncIterable<{ socket: AGServerSocket }>;
    listener(event: "disconnection"): AsyncIterable<{ socket: AGServerSocket }>;
    listener(event: string): AsyncIterable<unknown>;
  }

  export function attach(httpServer: HttpServer, options?: AGServerOptions): AGServer;

  const socketClusterServer: {
    attach: typeof attach;
  };

  export default socketClusterServer;
}
