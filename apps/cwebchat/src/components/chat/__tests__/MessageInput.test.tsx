import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

import { MessageInput } from "../MessageInput";

describe("MessageInput", () => {
  it("should render textarea and send button", () => {
    const mockOnSend = jest.fn();
    render(<MessageInput onSend={mockOnSend} />);

    expect(screen.getByTestId("message-input-textarea")).toBeInTheDocument();
    expect(screen.getByTestId("message-input-send-button")).toBeInTheDocument();
  });

  it("should display custom placeholder", () => {
    const mockOnSend = jest.fn();
    render(<MessageInput onSend={mockOnSend} placeholder="Custom placeholder" />);

    expect(
      screen.getByPlaceholderText("Custom placeholder")
    ).toBeInTheDocument();
  });

  it("should call onSend when form is submitted", async () => {
    const mockOnSend = jest.fn();
    const user = userEvent.setup();

    render(<MessageInput onSend={mockOnSend} />);

    const textarea = screen.getByTestId("message-input-textarea");
    const sendButton = screen.getByTestId("message-input-send-button");

    await user.type(textarea, "Hello, world!");
    await user.click(sendButton);

    expect(mockOnSend).toHaveBeenCalledWith("Hello, world!");
  });

  it("should clear input after sending", async () => {
    const mockOnSend = jest.fn();
    const user = userEvent.setup();

    render(<MessageInput onSend={mockOnSend} />);

    const textarea = screen.getByTestId(
      "message-input-textarea"
    ) as HTMLTextAreaElement;
    const sendButton = screen.getByTestId("message-input-send-button");

    await user.type(textarea, "Test message");
    await user.click(sendButton);

    expect(textarea.value).toBe("");
  });

  it("should not send empty messages", async () => {
    const mockOnSend = jest.fn();
    const user = userEvent.setup();

    render(<MessageInput onSend={mockOnSend} />);

    const sendButton = screen.getByTestId("message-input-send-button");

    await user.click(sendButton);

    expect(mockOnSend).not.toHaveBeenCalled();
  });

  it("should not send whitespace-only messages", async () => {
    const mockOnSend = jest.fn();
    const user = userEvent.setup();

    render(<MessageInput onSend={mockOnSend} />);

    const textarea = screen.getByTestId("message-input-textarea");
    const sendButton = screen.getByTestId("message-input-send-button");

    await user.type(textarea, "   ");
    await user.click(sendButton);

    expect(mockOnSend).not.toHaveBeenCalled();
  });

  it("should send message on Enter key", async () => {
    const mockOnSend = jest.fn();
    const user = userEvent.setup();

    render(<MessageInput onSend={mockOnSend} />);

    const textarea = screen.getByTestId("message-input-textarea");

    await user.type(textarea, "Test message{Enter}");

    expect(mockOnSend).toHaveBeenCalledWith("Test message");
  });

  it("should not send on Shift+Enter", async () => {
    const mockOnSend = jest.fn();
    const user = userEvent.setup();

    render(<MessageInput onSend={mockOnSend} />);

    const textarea = screen.getByTestId("message-input-textarea");

    await user.type(textarea, "Line 1{Shift>}{Enter}{/Shift}Line 2");

    expect(mockOnSend).not.toHaveBeenCalled();
  });

  it("should disable input when disabled prop is true", () => {
    const mockOnSend = jest.fn();
    render(<MessageInput onSend={mockOnSend} disabled={true} />);

    const textarea = screen.getByTestId("message-input-textarea");
    const sendButton = screen.getByTestId("message-input-send-button");

    expect(textarea).toBeDisabled();
    expect(sendButton).toBeDisabled();
  });

  it("should not send when disabled", async () => {
    const mockOnSend = jest.fn();
    const user = userEvent.setup();

    render(<MessageInput onSend={mockOnSend} disabled={true} />);

    const textarea = screen.getByTestId("message-input-textarea");
    const sendButton = screen.getByTestId("message-input-send-button");

    // Try to type (should not work because it's disabled)
    await user.click(textarea);

    // Try to click send button
    await user.click(sendButton);

    expect(mockOnSend).not.toHaveBeenCalled();
  });

  it("should disable send button when input is empty", () => {
    const mockOnSend = jest.fn();
    render(<MessageInput onSend={mockOnSend} />);

    const sendButton = screen.getByTestId("message-input-send-button");
    expect(sendButton).toBeDisabled();
  });

  it("should enable send button when input has content", async () => {
    const mockOnSend = jest.fn();
    const user = userEvent.setup();

    render(<MessageInput onSend={mockOnSend} />);

    const textarea = screen.getByTestId("message-input-textarea");
    const sendButton = screen.getByTestId("message-input-send-button");

    expect(sendButton).toBeDisabled();

    await user.type(textarea, "Test");

    expect(sendButton).not.toBeDisabled();
  });

  it("should update content on change", async () => {
    const mockOnSend = jest.fn();
    const user = userEvent.setup();

    render(<MessageInput onSend={mockOnSend} />);

    const textarea = screen.getByTestId(
      "message-input-textarea"
    ) as HTMLTextAreaElement;

    await user.type(textarea, "Hello");

    expect(textarea.value).toBe("Hello");
  });
});
