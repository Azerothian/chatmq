"use client";

/**
 * Props for QueueStatus component
 */
export interface QueueStatusProps {
  depth: number;
  active: number;
}

/**
 * QueueStatus component displays queue depth and active jobs
 */
export function QueueStatus({ depth, active }: QueueStatusProps) {
  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border">
      <h3 className="text-sm font-medium text-gray-700 mb-3">Queue Status</h3>
      <div className="grid grid-cols-2 gap-4">
        <div className="metric">
          <div className="text-xs text-gray-500 mb-1">Queue Depth</div>
          <div className="text-2xl font-bold text-blue-600">{depth}</div>
        </div>
        <div className="metric">
          <div className="text-xs text-gray-500 mb-1">Processing</div>
          <div className="text-2xl font-bold text-green-600">{active}</div>
        </div>
      </div>
    </div>
  );
}
