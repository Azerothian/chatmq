"use client";

import { useSocket } from "@/hooks/useSocket";

/**
 * Connection status indicator component
 * Displays the current socket connection state
 */
export function ConnectionStatus() {
  const { isConnected } = useSocket();

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm ${
        isConnected
          ? "bg-green-100 text-green-800"
          : "bg-red-100 text-red-800"
      }`}
    >
      <div
        className={`w-2 h-2 rounded-full ${
          isConnected ? "bg-green-500" : "bg-red-500"
        }`}
      />
      <span>{isConnected ? "Connected" : "Disconnected"}</span>
    </div>
  );
}
