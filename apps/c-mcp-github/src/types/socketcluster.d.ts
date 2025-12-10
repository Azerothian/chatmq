// Type definitions for socketcluster-client
/* eslint-disable @typescript-eslint/no-explicit-any */
declare module "socketcluster-client" {
  export interface AGClientSocket {
    invoke(event: string, data?: any): Promise<any>;
    transmit(event: string, data?: any): void;
    listener(event: string): AsyncIterable<any>;
    receiver?(event: string): AsyncIterable<{
      data: any;
      end(response: any): void;
      error(error: any): void;
    }>;
  }

  export interface SocketOptions {
    hostname: string;
    port: number;
    secure?: boolean;
    path?: string;
    autoReconnect?: boolean;
    autoReconnectOptions?: {
      initialDelay?: number;
      randomness?: number;
      multiplier?: number;
      maxDelay?: number;
    };
  }

  export function create(options: SocketOptions): AGClientSocket;

  const socketClusterClient: {
    create: (options: SocketOptions) => AGClientSocket;
  };

  export default socketClusterClient;
}
