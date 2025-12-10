"use client";

import { useMetrics } from "@/hooks/useMetrics";

import { MCPServers } from "./MCPServers";
import { MetricsGraph } from "./MetricsGraph";
import { QueueStatus } from "./QueueStatus";
import { TokensPerSecond } from "./TokensPerSecond";

/**
 * MetricsPanel component - Main dashboard for displaying real-time metrics
 */
export function MetricsPanel() {
  const metrics = useMetrics();

  return (
    <div className="metrics-panel space-y-4 p-4 h-full overflow-y-auto">
      <h2 className="text-lg font-semibold text-gray-800 mb-4">
        System Metrics
      </h2>

      <QueueStatus
        depth={metrics?.queueDepth ?? 0}
        active={metrics?.activeJobs ?? 0}
      />

      <TokensPerSecond value={metrics?.tokensPerSecond ?? 0} />

      <MCPServers />

      <MetricsGraph data={metrics} />

      {metrics && (
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <h3 className="text-sm font-medium text-gray-700 mb-3">
            Additional Metrics
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Latency P50:</span>
              <span className="font-medium">
                {metrics.requestLatencyP50.toFixed(2)}ms
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Latency P99:</span>
              <span className="font-medium">
                {metrics.requestLatencyP99.toFixed(2)}ms
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Error Rate:</span>
              <span
                className={`font-medium ${metrics.errorRate > 0 ? "text-red-600" : "text-green-600"}`}
              >
                {(metrics.errorRate * 100).toFixed(2)}%
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
