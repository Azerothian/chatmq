"use client";

/**
 * Props for TokensPerSecond component
 */
export interface TokensPerSecondProps {
  value: number;
}

/**
 * TokensPerSecond component displays current token processing rate
 */
export function TokensPerSecond({ value }: TokensPerSecondProps) {
  const formattedValue = value.toFixed(2);

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border">
      <h3 className="text-sm font-medium text-gray-700 mb-3">
        Processing Rate
      </h3>
      <div className="flex items-baseline">
        <div className="text-3xl font-bold text-purple-600">{formattedValue}</div>
        <div className="ml-2 text-sm text-gray-500">tokens/sec</div>
      </div>
    </div>
  );
}
