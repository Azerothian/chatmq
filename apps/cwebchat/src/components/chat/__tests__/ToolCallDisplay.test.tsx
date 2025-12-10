import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import type { ToolCall } from "@chatmq/shared";

import { ToolCallDisplay } from "../ToolCallDisplay";

describe("ToolCallDisplay", () => {
  const mockToolCalls: ToolCall[] = [
    {
      id: "tool-1",
      name: "search",
      arguments: { query: "test query", limit: 10 },
    },
    {
      id: "tool-2",
      name: "calculate",
      arguments: { expression: "2 + 2" },
    },
  ];

  it("should render null when no tool calls", () => {
    const { container } = render(<ToolCallDisplay toolCalls={[]} />);

    expect(container.firstChild).toBeNull();
  });

  it("should render tool calls header", () => {
    render(<ToolCallDisplay toolCalls={mockToolCalls} />);

    expect(screen.getByText("Tool Calls:")).toBeInTheDocument();
  });

  it("should render all tool call names", () => {
    render(<ToolCallDisplay toolCalls={mockToolCalls} />);

    expect(screen.getByText("search")).toBeInTheDocument();
    expect(screen.getByText("calculate")).toBeInTheDocument();
  });

  it("should render tool calls collapsed by default", () => {
    render(<ToolCallDisplay toolCalls={mockToolCalls} />);

    expect(screen.queryByText("Arguments:")).not.toBeInTheDocument();
    expect(screen.queryByText(/query/)).not.toBeInTheDocument();
  });

  it("should expand tool call when clicked", () => {
    render(<ToolCallDisplay toolCalls={mockToolCalls} />);

    const searchButton = screen.getByText("search");
    fireEvent.click(searchButton);

    expect(screen.getByText("Arguments:")).toBeInTheDocument();
    expect(screen.getByText(/"query": "test query"/)).toBeInTheDocument();
  });

  it("should collapse tool call when clicked again", () => {
    render(<ToolCallDisplay toolCalls={mockToolCalls} />);

    const searchButton = screen.getByText("search");

    // Expand
    fireEvent.click(searchButton);
    expect(screen.getByText("Arguments:")).toBeInTheDocument();

    // Collapse
    fireEvent.click(searchButton);
    expect(screen.queryByText("Arguments:")).not.toBeInTheDocument();
  });

  it("should display arguments as formatted JSON", () => {
    render(<ToolCallDisplay toolCalls={mockToolCalls} />);

    const searchButton = screen.getByText("search");
    fireEvent.click(searchButton);

    const argsElement = screen.getByText(/"query": "test query"/);
    expect(argsElement).toHaveClass("overflow-x-auto");
  });

  it("should show expand/collapse indicator", () => {
    render(<ToolCallDisplay toolCalls={mockToolCalls} />);

    const searchButton = screen.getByText("search").closest("button");
    expect(searchButton).toHaveTextContent("+");

    fireEvent.click(searchButton!);
    expect(searchButton).toHaveTextContent("−");
  });

  it("should handle multiple tool calls independently", () => {
    render(<ToolCallDisplay toolCalls={mockToolCalls} />);

    const searchButton = screen.getByText("search");
    const calculateButton = screen.getByText("calculate");

    // Expand first tool call
    fireEvent.click(searchButton);
    expect(screen.getByText(/"query": "test query"/)).toBeInTheDocument();
    expect(screen.queryByText(/"expression"/)).not.toBeInTheDocument();

    // Expand second tool call
    fireEvent.click(calculateButton);
    expect(screen.getByText(/"expression": "2 \+ 2"/)).toBeInTheDocument();

    // Both should be visible
    expect(screen.getByText(/"query": "test query"/)).toBeInTheDocument();
  });

  it("should render with correct test ids", () => {
    render(<ToolCallDisplay toolCalls={mockToolCalls} />);

    expect(screen.getByTestId("tool-call-tool-1")).toBeInTheDocument();
    expect(screen.getByTestId("tool-call-tool-2")).toBeInTheDocument();
  });

  it("should handle complex nested arguments", () => {
    const complexToolCall: ToolCall[] = [
      {
        id: "tool-3",
        name: "complexTool",
        arguments: {
          nested: {
            deep: {
              value: "test",
            },
          },
          array: [1, 2, 3],
        },
      },
    ];

    render(<ToolCallDisplay toolCalls={complexToolCall} />);

    const button = screen.getByText("complexTool");
    fireEvent.click(button);

    expect(screen.getByText(/"nested"/)).toBeInTheDocument();
    expect(screen.getByText(/"array"/)).toBeInTheDocument();
  });
});
