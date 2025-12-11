"use client";

import { useSession } from "next-auth/react";
import React, {
  createContext,
  useCallback,
  useEffect,
  useState,
} from "react";
import type { Socket } from "socket.io-client";

import { createSocket } from "./socket";

/**
 * Socket context value
 */
export interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
  invoke: <T>(event: string, data?: unknown) => Promise<T>;
}

/**
 * Socket context for managing socket connection
 */
export const SocketContext = createContext<SocketContextValue | null>(null);

/**
 * Socket provider component that manages the socket connection lifecycle
 */
export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (session?.accessToken) {
      // Connect to the Next.js server's Socket.io endpoint (same origin)
      // The server proxies requests to cserv via SocketCluster
      const socketUrl =
        process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:3000";

      const newSocket = createSocket({
        url: socketUrl,
        getToken: async () => session.accessToken || null,
      });

      newSocket.on("connect", () => setIsConnected(true));
      newSocket.on("disconnect", () => setIsConnected(false));
      newSocket.connect();

      setSocket(newSocket);

      return () => {
        newSocket.disconnect();
      };
    } else {
      // Clean up socket when session is lost
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setIsConnected(false);
      }
    }
  }, [session?.accessToken]);

  const invoke = useCallback(
    async <T,>(event: string, data?: unknown): Promise<T> => {
      if (!socket) {
        throw new Error("Socket not connected");
      }
      if (!isConnected) {
        throw new Error("Socket is not connected to server");
      }
      return socket.emitWithAck(event, data);
    },
    [socket, isConnected]
  );

  return (
    <SocketContext.Provider value={{ socket, isConnected, invoke }}>
      {children}
    </SocketContext.Provider>
  );
}
