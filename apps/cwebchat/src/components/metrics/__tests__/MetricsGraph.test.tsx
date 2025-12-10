import { render, screen } from "@testing-library/react";

import type { LLMMetrics } from "@/hooks/useMetrics";

import { MetricsGraph } from "../MetricsGraph";

// Mock recharts to avoid canvas issues in tests
jest.mock("recharts", () => ({
  LineChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="line-chart">{children}</div>
  ),
  Line: ({ dataKey }: { dataKey: string }) => (
    <div data-testid={`line-${dataKey}`} />
  ),
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  Tooltip: () => <div data-testid="tooltip" />,
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="responsive-container">{children}</div>
  ),
  Legend: () => <div data-testid="legend" />,
}));

describe("MetricsGraph", () => {
  it("should show waiting message when no data", () => {
    render(<MetricsGraph data={null} />);

    expect(screen.getByText("Metrics History")).toBeInTheDocument();
    expect(screen.getByText("Waiting for metrics data...")).toBeInTheDocument();
  });

  it("should render chart when data is provided", () => {
    const mockMetrics: LLMMetrics = {
      queueDepth: 5,
      activeJobs: 2,
      tokensPerSecond: 150.5,
      requestLatencyP50: 200,
      requestLatencyP99: 500,
      errorRate: 0.01,
    };

    const { rerender } = render(<MetricsGraph data={null} />);
    rerender(<MetricsGraph data={mockMetrics} />);

    expect(screen.getByTestId("line-chart")).toBeInTheDocument();
    expect(screen.getByTestId("responsive-container")).toBeInTheDocument();
  });

  it("should render all three lines in the chart", () => {
    const mockMetrics: LLMMetrics = {
      queueDepth: 5,
      activeJobs: 2,
      tokensPerSecond: 150.5,
      requestLatencyP50: 200,
      requestLatencyP99: 500,
      errorRate: 0.01,
    };

    const { rerender } = render(<MetricsGraph data={null} />);
    rerender(<MetricsGraph data={mockMetrics} />);

    expect(screen.getByTestId("line-tokensPerSecond")).toBeInTheDocument();
    expect(screen.getByTestId("line-queueDepth")).toBeInTheDocument();
    expect(screen.getByTestId("line-activeJobs")).toBeInTheDocument();
  });

  it("should have title", () => {
    render(<MetricsGraph data={null} />);

    expect(screen.getByText("Metrics History")).toBeInTheDocument();
  });
});
