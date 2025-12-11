"use client";

import { Badge } from "@/components/ui/badge";
import { useSocket } from "@/hooks/useSocket";
import { cn } from "@/lib/utils";

/**
 * Connection status indicator component
 * Displays the current socket connection state
 */
export function ConnectionStatus() {
  const { isConnected } = useSocket();

  return (
    <Badge
      variant={isConnected ? "default" : "destructive"}
      className={cn(
        "inline-flex items-center gap-2",
        isConnected && "bg-green-100 text-green-800 hover:bg-green-100"
      )}
    >
      <div
        className={cn(
          "w-2 h-2 rounded-full",
          isConnected ? "bg-green-500" : "bg-red-500"
        )}
      />
      <span>{isConnected ? "Connected" : "Disconnected"}</span>
    </Badge>
  );
}
