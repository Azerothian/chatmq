import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

import { SocketContext, type SocketContextValue } from "@/lib/socket-context";
import type { LLMMetrics } from "@/hooks/useMetrics";

import { MetricsPanel } from "../MetricsPanel";

// Mock recharts
jest.mock("recharts", () => ({
  LineChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="line-chart">{children}</div>
  ),
  Line: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  Tooltip: () => <div />,
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  Legend: () => <div />,
}));

describe("MetricsPanel", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });
  });

  afterEach(() => {
    queryClient.clear();
  });

  it("should render panel title", () => {
    const mockSocket = {
      on: jest.fn(),
      off: jest.fn(),
    };

    const mockInvoke = jest.fn();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: mockSocket as any,
      isConnected: true,
      invoke: mockInvoke,
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <SocketContext.Provider value={mockContextValue}>
          {children}
        </SocketContext.Provider>
      </QueryClientProvider>
    );

    render(<MetricsPanel />, { wrapper });

    expect(screen.getByText("System Metrics")).toBeInTheDocument();
  });

  it("should render all metric components with zero values when no data", () => {
    const mockSocket = {
      on: jest.fn(),
      off: jest.fn(),
    };

    const mockInvoke = jest.fn();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: mockSocket as any,
      isConnected: true,
      invoke: mockInvoke,
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <SocketContext.Provider value={mockContextValue}>
          {children}
        </SocketContext.Provider>
      </QueryClientProvider>
    );

    render(<MetricsPanel />, { wrapper });

    expect(screen.getByText("Queue Status")).toBeInTheDocument();
    expect(screen.getByText("Processing Rate")).toBeInTheDocument();
    expect(screen.getByText("MCP Servers")).toBeInTheDocument();
    expect(screen.getByText("Metrics History")).toBeInTheDocument();
  });

  it("should render additional metrics when data is available", async () => {
    let metricsHandler: (data: LLMMetrics) => void;

    const mockSocket = {
      on: jest.fn((event, handler) => {
        if (event === "metrics") {
          metricsHandler = handler;
        }
      }),
      off: jest.fn(),
    };

    const mockInvoke = jest.fn();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: mockSocket as any,
      isConnected: true,
      invoke: mockInvoke,
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <SocketContext.Provider value={mockContextValue}>
          {children}
        </SocketContext.Provider>
      </QueryClientProvider>
    );

    render(<MetricsPanel />, { wrapper });

    const testMetrics: LLMMetrics = {
      queueDepth: 5,
      activeJobs: 2,
      tokensPerSecond: 150.5,
      requestLatencyP50: 200.5,
      requestLatencyP99: 500.75,
      errorRate: 0.01,
    };

    // Trigger metrics update
    metricsHandler!(testMetrics);

    await waitFor(() => {
      expect(screen.getByText("Additional Metrics")).toBeInTheDocument();
    });

    expect(screen.getByText("Latency P50:")).toBeInTheDocument();
    expect(screen.getByText("200.50ms")).toBeInTheDocument();
    expect(screen.getByText("Latency P99:")).toBeInTheDocument();
    expect(screen.getByText("500.75ms")).toBeInTheDocument();
    expect(screen.getByText("Error Rate:")).toBeInTheDocument();
    expect(screen.getByText("1.00%")).toBeInTheDocument();
  });

  it("should display error rate in red when greater than zero", async () => {
    let metricsHandler: (data: LLMMetrics) => void;

    const mockSocket = {
      on: jest.fn((event, handler) => {
        if (event === "metrics") {
          metricsHandler = handler;
        }
      }),
      off: jest.fn(),
    };

    const mockInvoke = jest.fn();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: mockSocket as any,
      isConnected: true,
      invoke: mockInvoke,
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <SocketContext.Provider value={mockContextValue}>
          {children}
        </SocketContext.Provider>
      </QueryClientProvider>
    );

    const { container } = render(<MetricsPanel />, { wrapper });

    const testMetrics: LLMMetrics = {
      queueDepth: 5,
      activeJobs: 2,
      tokensPerSecond: 150.5,
      requestLatencyP50: 200.5,
      requestLatencyP99: 500.75,
      errorRate: 0.05,
    };

    metricsHandler!(testMetrics);

    await waitFor(() => {
      const errorRateElement = screen.getByText("5.00%");
      expect(errorRateElement).toHaveClass("text-red-600");
    });
  });

  it("should display error rate in green when zero", async () => {
    let metricsHandler: (data: LLMMetrics) => void;

    const mockSocket = {
      on: jest.fn((event, handler) => {
        if (event === "metrics") {
          metricsHandler = handler;
        }
      }),
      off: jest.fn(),
    };

    const mockInvoke = jest.fn();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: mockSocket as any,
      isConnected: true,
      invoke: mockInvoke,
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <SocketContext.Provider value={mockContextValue}>
          {children}
        </SocketContext.Provider>
      </QueryClientProvider>
    );

    const { container } = render(<MetricsPanel />, { wrapper });

    const testMetrics: LLMMetrics = {
      queueDepth: 5,
      activeJobs: 2,
      tokensPerSecond: 150.5,
      requestLatencyP50: 200.5,
      requestLatencyP99: 500.75,
      errorRate: 0,
    };

    metricsHandler!(testMetrics);

    await waitFor(() => {
      const errorRateElement = screen.getByText("0.00%");
      expect(errorRateElement).toHaveClass("text-green-600");
    });
  });
});
