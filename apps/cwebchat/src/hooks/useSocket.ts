"use client";

import { useContext } from "react";

import { SocketContext, type SocketContextValue } from "@/lib/socket-context";

/**
 * Hook to access socket context
 * @returns Socket context value
 * @throws Error if used outside SocketProvider
 */
export function useSocket(): SocketContextValue {
  const context = useContext(SocketContext);

  if (!context) {
    throw new Error("useSocket must be used within a SocketProvider");
  }

  return context;
}
