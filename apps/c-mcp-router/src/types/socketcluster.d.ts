declare module "socketcluster-client" {
  export interface AGClientSocket {
    // Add receiver method that's not in the official types
    receiver(procedureName: string): AsyncIterable<{
      data: unknown;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      end: (response: any) => void;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      error: (error: any) => void;
    }>;
    invoke<T = unknown>(procedureName: string, data?: unknown): Promise<T>;
    listener(eventName: string): AsyncIterable<unknown>;
    disconnect(): void;
  }

  export interface SocketClusterClientOptions {
    hostname?: string;
    port?: number;
    secure?: boolean;
    path?: string;
    autoConnect?: boolean;
    autoReconnect?: boolean;
    ackTimeout?: number;
  }

  export function create(options?: SocketClusterClientOptions): AGClientSocket;

  const socketClusterClient: {
    create(options?: SocketClusterClientOptions): AGClientSocket;
  };

  export default socketClusterClient;
}
