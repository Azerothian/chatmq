import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ConversationItem } from "../ConversationItem";
import { useConversations } from "@/hooks/useConversations";
import type { Conversation } from "@chatmq/shared";

// Mock dependencies
jest.mock("@/hooks/useConversations");

const mockUpdate = jest.fn();
const mockArchive = jest.fn();

const mockConversation: Conversation = {
  _id: "conv123",
  userId: "user1",
  title: "Test Conversation",
  createdAt: new Date("2024-01-01"),
  updatedAt: new Date("2024-01-01"),
  metadata: { mcpServersUsed: [], totalTokens: 0 },
  status: "active",
};

describe("ConversationItem", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useConversations as jest.Mock).mockReturnValue({
      update: mockUpdate,
      archive: mockArchive,
    });
  });

  it("should render conversation title", () => {
    const mockOnClick = jest.fn();
    render(
      <ConversationItem conversation={mockConversation} onClick={mockOnClick} />
    );
    expect(screen.getByText("Test Conversation")).toBeInTheDocument();
  });

  it("should display relative time", () => {
    const mockOnClick = jest.fn();
    const recentConversation = {
      ...mockConversation,
      updatedAt: new Date(Date.now() - 60000 * 30), // 30 minutes ago
    };
    render(
      <ConversationItem conversation={recentConversation} onClick={mockOnClick} />
    );
    expect(screen.getByText(/ago/)).toBeInTheDocument();
  });

  it("should call onClick when clicked", () => {
    const mockOnClick = jest.fn();
    render(
      <ConversationItem conversation={mockConversation} onClick={mockOnClick} />
    );
    fireEvent.click(screen.getByText("Test Conversation"));
    expect(mockOnClick).toHaveBeenCalledTimes(1);
  });

  it("should show active state", () => {
    const mockOnClick = jest.fn();
    const { container } = render(
      <ConversationItem
        conversation={mockConversation}
        onClick={mockOnClick}
        isActive={true}
      />
    );
    const activeElement = container.querySelector(".bg-blue-50");
    expect(activeElement).toBeInTheDocument();
  });

  it("should show edit and archive buttons on hover", () => {
    const mockOnClick = jest.fn();
    const { container } = render(
      <ConversationItem conversation={mockConversation} onClick={mockOnClick} />
    );

    const conversationDiv = container.querySelector(".group");
    expect(conversationDiv).toBeInTheDocument();

    // Simulate hover
    fireEvent.mouseEnter(conversationDiv!);

    const editButton = screen.getByLabelText("Edit conversation title");
    const archiveButton = screen.getByLabelText("Archive conversation");

    expect(editButton).toBeInTheDocument();
    expect(archiveButton).toBeInTheDocument();
  });

  it("should enter edit mode when edit button clicked", () => {
    const mockOnClick = jest.fn();
    const { container } = render(
      <ConversationItem conversation={mockConversation} onClick={mockOnClick} />
    );

    const conversationDiv = container.querySelector(".group");
    fireEvent.mouseEnter(conversationDiv!);

    const editButton = screen.getByLabelText("Edit conversation title");
    fireEvent.click(editButton);

    const input = screen.getByRole("textbox");
    expect(input).toBeInTheDocument();
    expect(input).toHaveValue("Test Conversation");
  });

  it("should save title on blur", async () => {
    const mockOnClick = jest.fn();
    const { container } = render(
      <ConversationItem conversation={mockConversation} onClick={mockOnClick} />
    );

    const conversationDiv = container.querySelector(".group");
    fireEvent.mouseEnter(conversationDiv!);

    const editButton = screen.getByLabelText("Edit conversation title");
    fireEvent.click(editButton);

    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "Updated Title" } });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledWith("conv123", {
        title: "Updated Title",
      });
    });
  });

  it("should save title on Enter key", async () => {
    const mockOnClick = jest.fn();
    const { container } = render(
      <ConversationItem conversation={mockConversation} onClick={mockOnClick} />
    );

    const conversationDiv = container.querySelector(".group");
    fireEvent.mouseEnter(conversationDiv!);

    const editButton = screen.getByLabelText("Edit conversation title");
    fireEvent.click(editButton);

    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "New Title" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledWith("conv123", { title: "New Title" });
    });
  });

  it("should cancel edit on Escape key", () => {
    const mockOnClick = jest.fn();
    const { container } = render(
      <ConversationItem conversation={mockConversation} onClick={mockOnClick} />
    );

    const conversationDiv = container.querySelector(".group");
    fireEvent.mouseEnter(conversationDiv!);

    const editButton = screen.getByLabelText("Edit conversation title");
    fireEvent.click(editButton);

    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "Should not save" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(mockUpdate).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("should archive conversation when archive button clicked and confirmed", () => {
    const mockOnClick = jest.fn();
    global.confirm = jest.fn(() => true);

    const { container } = render(
      <ConversationItem conversation={mockConversation} onClick={mockOnClick} />
    );

    const conversationDiv = container.querySelector(".group");
    fireEvent.mouseEnter(conversationDiv!);

    const archiveButton = screen.getByLabelText("Archive conversation");
    fireEvent.click(archiveButton);

    expect(global.confirm).toHaveBeenCalledWith("Archive this conversation?");
    expect(mockArchive).toHaveBeenCalledWith("conv123");
  });

  it("should not archive when confirmation is cancelled", () => {
    const mockOnClick = jest.fn();
    global.confirm = jest.fn(() => false);

    const { container } = render(
      <ConversationItem conversation={mockConversation} onClick={mockOnClick} />
    );

    const conversationDiv = container.querySelector(".group");
    fireEvent.mouseEnter(conversationDiv!);

    const archiveButton = screen.getByLabelText("Archive conversation");
    fireEvent.click(archiveButton);

    expect(global.confirm).toHaveBeenCalled();
    expect(mockArchive).not.toHaveBeenCalled();
  });

  it("should render 'New Conversation' when title is empty", () => {
    const mockOnClick = jest.fn();
    const emptyTitleConversation = { ...mockConversation, title: "" };
    render(
      <ConversationItem
        conversation={emptyTitleConversation}
        onClick={mockOnClick}
      />
    );
    expect(screen.getByText("New Conversation")).toBeInTheDocument();
  });
});
