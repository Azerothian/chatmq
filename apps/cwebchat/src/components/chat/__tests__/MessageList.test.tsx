import { render, screen } from "@testing-library/react";
import React from "react";
import type { Message as MessageType } from "@chatmq/shared";

import { MessageList } from "../MessageList";

describe("MessageList", () => {
  const mockMessages: MessageType[] = [
    {
      _id: "msg-1",
      conversationId: "conv-1",
      role: "user",
      content: "Hello",
      timestamp: new Date(),
    },
    {
      _id: "msg-2",
      conversationId: "conv-1",
      role: "assistant",
      content: "Hi there!",
      timestamp: new Date(),
    },
  ];

  it("should render loading state", () => {
    render(<MessageList messages={[]} isLoading={true} />);

    expect(screen.getByTestId("message-list-loading")).toBeInTheDocument();
    expect(screen.getByText("Loading messages...")).toBeInTheDocument();
  });

  it("should render empty state when no messages", () => {
    render(<MessageList messages={[]} isLoading={false} />);

    expect(screen.getByTestId("message-list-empty")).toBeInTheDocument();
    expect(screen.getByText("No messages yet")).toBeInTheDocument();
    expect(
      screen.getByText("Start a conversation by sending a message")
    ).toBeInTheDocument();
  });

  it("should render list of messages", () => {
    render(<MessageList messages={mockMessages} isLoading={false} />);

    expect(screen.getByTestId("message-list")).toBeInTheDocument();
    expect(screen.getByText("Hello")).toBeInTheDocument();
    expect(screen.getByText("Hi there!")).toBeInTheDocument();
  });

  it("should render streaming message when streaming", () => {
    render(
      <MessageList
        messages={mockMessages}
        isLoading={false}
        isStreaming={true}
        streamingMessage="Streaming response..."
      />
    );

    expect(screen.getByTestId("streaming-message")).toBeInTheDocument();
    expect(screen.getByText(/Streaming response.../)).toBeInTheDocument();
  });

  it("should not render streaming message when not streaming", () => {
    render(
      <MessageList
        messages={mockMessages}
        isLoading={false}
        isStreaming={false}
      />
    );

    expect(screen.queryByTestId("streaming-message")).not.toBeInTheDocument();
  });

  it("should display tokens per second in streaming message", () => {
    render(
      <MessageList
        messages={mockMessages}
        isLoading={false}
        isStreaming={true}
        streamingMessage="Response"
        tokensPerSecond={42.5}
      />
    );

    expect(screen.getByText("42.5 tokens/sec")).toBeInTheDocument();
  });

  it("should render each message with unique key", () => {
    const { container } = render(
      <MessageList messages={mockMessages} isLoading={false} />
    );

    expect(container.querySelector('[data-testid="message-msg-1"]')).toBeInTheDocument();
    expect(container.querySelector('[data-testid="message-msg-2"]')).toBeInTheDocument();
  });

  it("should not show empty state when streaming but no messages", () => {
    render(
      <MessageList
        messages={[]}
        isLoading={false}
        isStreaming={true}
        streamingMessage="Thinking..."
      />
    );

    expect(screen.queryByTestId("message-list-empty")).not.toBeInTheDocument();
    expect(screen.getByTestId("message-list")).toBeInTheDocument();
  });
});
