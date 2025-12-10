"use client";

import { useEffect, useState } from "react";

import { useSocket } from "@/hooks/useSocket";

/**
 * LLM metrics data structure
 */
export interface LLMMetrics {
  queueDepth: number;
  activeJobs: number;
  tokensPerSecond: number;
  requestLatencyP50: number;
  requestLatencyP99: number;
  errorRate: number;
}

/**
 * Hook to subscribe to real-time LLM metrics
 * @returns Current metrics or null if not available
 */
export function useMetrics() {
  const { socket } = useSocket();
  const [metrics, setMetrics] = useState<LLMMetrics | null>(null);

  useEffect(() => {
    if (!socket) return;

    // Subscribe to metrics channel
    const handleMetrics = (data: LLMMetrics) => {
      setMetrics(data);
    };

    socket.on("metrics", handleMetrics);

    return () => {
      socket.off("metrics", handleMetrics);
    };
  }, [socket]);

  return metrics;
}
