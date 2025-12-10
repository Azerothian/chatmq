import { render, screen } from "@testing-library/react";
import React from "react";

import { StreamingMessage } from "../StreamingMessage";

describe("StreamingMessage", () => {
  it("should render streaming message with content", () => {
    render(<StreamingMessage content="Hello, I am streaming..." />);

    expect(screen.getByTestId("streaming-message")).toBeInTheDocument();
    expect(screen.getByText(/Hello, I am streaming.../)).toBeInTheDocument();
  });

  it("should display AI avatar", () => {
    render(<StreamingMessage content="Test" />);

    expect(screen.getByText("AI")).toBeInTheDocument();
  });

  it("should show cursor animation", () => {
    const { container } = render(<StreamingMessage content="Test" />);

    const cursor = container.querySelector(".animate-pulse");
    expect(cursor).toBeInTheDocument();
  });

  it("should display tokens per second when provided", () => {
    render(<StreamingMessage content="Test" tokensPerSecond={42.5} />);

    expect(screen.getByText("42.5 tokens/sec")).toBeInTheDocument();
  });

  it("should not display tokens per second when zero", () => {
    render(<StreamingMessage content="Test" tokensPerSecond={0} />);

    expect(screen.queryByText(/tokens\/sec/)).not.toBeInTheDocument();
  });

  it("should not display tokens per second when not provided", () => {
    render(<StreamingMessage content="Test" />);

    expect(screen.queryByText(/tokens\/sec/)).not.toBeInTheDocument();
  });

  it("should show thinking indicator when no content", () => {
    render(<StreamingMessage content="" />);

    expect(screen.getByText("Thinking...")).toBeInTheDocument();
  });

  it("should not show thinking indicator when content exists", () => {
    render(<StreamingMessage content="Hello" />);

    expect(screen.queryByText("Thinking...")).not.toBeInTheDocument();
  });

  it("should preserve whitespace in content", () => {
    render(<StreamingMessage content="Line 1\nLine 2" />);

    const contentElement = screen.getByText(/Line 1/);
    expect(contentElement).toHaveClass("whitespace-pre-wrap");
  });

  it("should apply correct styling", () => {
    const { container } = render(<StreamingMessage content="Test" />);

    const messageContainer = screen.getByTestId("streaming-message");
    expect(messageContainer).toHaveClass("justify-start");

    const messageContent = container.querySelector(".bg-gray-100");
    expect(messageContent).toBeInTheDocument();
  });

  it("should format tokens per second to one decimal place", () => {
    render(<StreamingMessage content="Test" tokensPerSecond={42.567} />);

    expect(screen.getByText("42.6 tokens/sec")).toBeInTheDocument();
  });
});
