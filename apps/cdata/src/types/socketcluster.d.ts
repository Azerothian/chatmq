declare module "socketcluster-client" {
  export interface AGClientSocketOptions {
    hostname: string;
    port: number;
    secure?: boolean;
    autoConnect?: boolean;
  }

  export interface AGClientSocket {
    id: string;
    state: string;
    connect(): void;
    disconnect(): void;
    invoke(event: string, data: unknown): Promise<unknown>;
    transmit(event: string, data: unknown): void;
    listener(event: string): AsyncIterable<{ error?: Error }>;
    procedure(name: string): AsyncIterable<{
      data: unknown;
      end: (data: unknown) => void;
      error: (error: Error) => void;
    }>;
  }

  export function create(options: AGClientSocketOptions): AGClientSocket;

  const socketClusterClient: {
    create: typeof create;
  };

  export default socketClusterClient;
}
