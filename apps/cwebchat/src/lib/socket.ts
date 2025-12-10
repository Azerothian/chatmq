import { io, type Socket } from "socket.io-client";

/**
 * Configuration for creating a socket connection
 */
export interface SocketConfig {
  url: string;
  getToken: () => Promise<string | null>;
}

/**
 * Creates a Socket.io client configured for ChatMQ
 * @param config - Socket configuration
 * @returns Configured Socket.io instance
 */
export function createSocket(config: SocketConfig): Socket {
  const socket = io(config.url, {
    autoConnect: false,
    auth: async (cb) => {
      const token = await config.getToken();
      cb({ token });
    },
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });

  return socket;
}
