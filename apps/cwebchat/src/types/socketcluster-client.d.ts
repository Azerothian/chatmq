declare module "socketcluster-client" {
  export interface AGClientSocket {
    id: string;
    state: string;

    invoke<T = unknown>(event: string, data?: unknown): Promise<T>;
    transmit(event: string, data?: unknown): void;

    listener(event: string): AsyncIterable<unknown>;

    subscribe(channelName: string): { name: string };
    unsubscribe(channelName: string): void;

    disconnect(code?: number, reason?: string): void;
    connect(): void;
  }

  export interface ClientOptions {
    hostname?: string;
    port?: number;
    path?: string;
    secure?: boolean;
    autoConnect?: boolean;
    autoReconnect?: boolean;
    autoReconnectOptions?: {
      initialDelay?: number;
      randomness?: number;
      multiplier?: number;
      maxDelay?: number;
    };
  }

  export function create(options?: ClientOptions): AGClientSocket;

  const socketClusterClient: {
    create(options?: ClientOptions): AGClientSocket;
  };

  export default socketClusterClient;
}
