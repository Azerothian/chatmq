import { render, screen } from "@testing-library/react";
import React from "react";
import type { Message as MessageType } from "@chatmq/shared";

import { Message } from "../Message";

describe("Message", () => {
  const baseMessage: MessageType = {
    _id: "msg-1",
    conversationId: "conv-1",
    role: "user",
    content: "Hello, world!",
    timestamp: new Date(),
  };

  it("should render user message with correct styling", () => {
    render(<Message message={baseMessage} />);

    const messageElement = screen.getByTestId("message-msg-1");
    expect(messageElement).toBeInTheDocument();
    expect(screen.getByText("Hello, world!")).toBeInTheDocument();
    expect(screen.getByText("U")).toBeInTheDocument();
  });

  it("should render assistant message with correct styling", () => {
    const assistantMessage: MessageType = {
      ...baseMessage,
      role: "assistant",
      _id: "msg-2",
    };

    render(<Message message={assistantMessage} />);

    const messageElement = screen.getByTestId("message-msg-2");
    expect(messageElement).toBeInTheDocument();
    expect(screen.getByText("AI")).toBeInTheDocument();
  });

  it("should render system message with correct styling", () => {
    const systemMessage: MessageType = {
      ...baseMessage,
      role: "system",
      _id: "msg-3",
      content: "System notification",
    };

    render(<Message message={systemMessage} />);

    expect(screen.getByText("System notification")).toBeInTheDocument();
    expect(screen.getByText("S")).toBeInTheDocument();
  });

  it("should display token count when provided", () => {
    const messageWithTokens: MessageType = {
      ...baseMessage,
      tokens: 42,
    };

    render(<Message message={messageWithTokens} />);

    expect(screen.getByText("42 tokens")).toBeInTheDocument();
  });

  it("should not display token count when not provided", () => {
    render(<Message message={baseMessage} />);

    expect(screen.queryByText(/tokens/)).not.toBeInTheDocument();
  });

  it("should render tool calls when provided", () => {
    const messageWithTools: MessageType = {
      ...baseMessage,
      role: "assistant",
      toolCalls: [
        {
          id: "tool-1",
          name: "search",
          arguments: { query: "test" },
        },
      ],
    };

    render(<Message message={messageWithTools} />);

    expect(screen.getByText("Tool Calls:")).toBeInTheDocument();
    expect(screen.getByText("search")).toBeInTheDocument();
  });

  it("should preserve whitespace and line breaks in content", () => {
    const messageWithFormatting: MessageType = {
      ...baseMessage,
      content: "Line 1\nLine 2\n  Indented",
    };

    render(<Message message={messageWithFormatting} />);

    const contentElement = screen.getByText(/Line 1/);
    expect(contentElement).toHaveClass("whitespace-pre-wrap");
  });

  it("should apply correct alignment for user messages", () => {
    render(<Message message={baseMessage} />);

    const messageContainer = screen.getByTestId("message-msg-1");
    expect(messageContainer).toHaveClass("justify-end");
  });

  it("should apply correct alignment for assistant messages", () => {
    const assistantMessage: MessageType = {
      ...baseMessage,
      role: "assistant",
      _id: "msg-2",
    };

    render(<Message message={assistantMessage} />);

    const messageContainer = screen.getByTestId("message-msg-2");
    expect(messageContainer).toHaveClass("justify-start");
  });
});
