"use client";

import { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

import type { LLMMetrics } from "@/hooks/useMetrics";

/**
 * Props for MetricsGraph component
 */
export interface MetricsGraphProps {
  data: LLMMetrics | null;
}

/**
 * Metrics data point with timestamp
 */
interface MetricsPoint extends Partial<LLMMetrics> {
  time: number;
  formattedTime: string;
}

/**
 * MetricsGraph component displays real-time metrics graph
 */
export function MetricsGraph({ data }: MetricsGraphProps) {
  const [history, setHistory] = useState<MetricsPoint[]>([]);

  useEffect(() => {
    if (data) {
      const now = Date.now();
      const timeString = new Date(now).toLocaleTimeString();

      setHistory((prev) => {
        const updated = [
          ...prev.slice(-59), // Keep last 59 points
          {
            time: now,
            formattedTime: timeString,
            ...data,
          },
        ];
        return updated;
      });
    }
  }, [data]);

  if (history.length === 0) {
    return (
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <h3 className="text-sm font-medium text-gray-700 mb-3">
          Metrics History
        </h3>
        <div className="h-48 flex items-center justify-center text-gray-500">
          Waiting for metrics data...
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border">
      <h3 className="text-sm font-medium text-gray-700 mb-3">
        Metrics History
      </h3>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={history}>
          <XAxis
            dataKey="formattedTime"
            tick={{ fontSize: 10 }}
            interval="preserveStartEnd"
          />
          <YAxis tick={{ fontSize: 10 }} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Line
            type="monotone"
            dataKey="tokensPerSecond"
            stroke="#8b5cf6"
            strokeWidth={2}
            dot={false}
            name="Tokens/sec"
          />
          <Line
            type="monotone"
            dataKey="queueDepth"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={false}
            name="Queue Depth"
          />
          <Line
            type="monotone"
            dataKey="activeJobs"
            stroke="#10b981"
            strokeWidth={2}
            dot={false}
            name="Active Jobs"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
