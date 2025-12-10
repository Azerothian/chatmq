import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useRouter, useParams } from "next/navigation";
import { ConversationList } from "../ConversationList";
import { useConversations } from "@/hooks/useConversations";

// Mock dependencies
jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  useParams: jest.fn(),
}));

jest.mock("@/hooks/useConversations");

const mockPush = jest.fn();
const mockCreate = jest.fn();

describe("ConversationList", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
    (useParams as jest.Mock).mockReturnValue({});
  });

  it("should render loading skeleton when loading", () => {
    (useConversations as jest.Mock).mockReturnValue({
      conversations: [],
      isLoading: true,
      create: mockCreate,
    });

    render(<ConversationList />);
    const skeletons = screen.getAllByRole("generic").filter((el) =>
      el.className.includes("animate-pulse")
    );
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("should render empty state when no conversations", () => {
    (useConversations as jest.Mock).mockReturnValue({
      conversations: [],
      isLoading: false,
      create: mockCreate,
    });

    render(<ConversationList />);
    expect(screen.getByText("No conversations yet")).toBeInTheDocument();
    expect(screen.getByText("Click \"New Chat\" to start")).toBeInTheDocument();
  });

  it("should render conversation list", () => {
    const mockConversations = [
      {
        _id: "1",
        userId: "user1",
        title: "Test Conversation 1",
        createdAt: new Date("2024-01-01"),
        updatedAt: new Date("2024-01-01"),
        metadata: { mcpServersUsed: [], totalTokens: 0 },
        status: "active" as const,
      },
      {
        _id: "2",
        userId: "user1",
        title: "Test Conversation 2",
        createdAt: new Date("2024-01-02"),
        updatedAt: new Date("2024-01-02"),
        metadata: { mcpServersUsed: [], totalTokens: 0 },
        status: "active" as const,
      },
    ];

    (useConversations as jest.Mock).mockReturnValue({
      conversations: mockConversations,
      isLoading: false,
      create: mockCreate,
    });

    render(<ConversationList />);
    expect(screen.getByText("Test Conversation 1")).toBeInTheDocument();
    expect(screen.getByText("Test Conversation 2")).toBeInTheDocument();
  });

  it("should call create when New Chat button is clicked", () => {
    (useConversations as jest.Mock).mockReturnValue({
      conversations: [],
      isLoading: false,
      create: mockCreate,
    });

    render(<ConversationList />);
    const newChatButton = screen.getByText("New Chat");
    fireEvent.click(newChatButton);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it("should navigate to conversation when clicked", () => {
    const mockConversations = [
      {
        _id: "conv123",
        userId: "user1",
        title: "Test Conversation",
        createdAt: new Date("2024-01-01"),
        updatedAt: new Date("2024-01-01"),
        metadata: { mcpServersUsed: [], totalTokens: 0 },
        status: "active" as const,
      },
    ];

    (useConversations as jest.Mock).mockReturnValue({
      conversations: mockConversations,
      isLoading: false,
      create: mockCreate,
    });

    render(<ConversationList />);
    const conversation = screen.getByText("Test Conversation");
    fireEvent.click(conversation);
    expect(mockPush).toHaveBeenCalledWith("/chat/conv123");
  });

  it("should highlight active conversation", () => {
    const mockConversations = [
      {
        _id: "active-conv",
        userId: "user1",
        title: "Active Conversation",
        createdAt: new Date("2024-01-01"),
        updatedAt: new Date("2024-01-01"),
        metadata: { mcpServersUsed: [], totalTokens: 0 },
        status: "active" as const,
      },
    ];

    (useParams as jest.Mock).mockReturnValue({ id: "active-conv" });
    (useConversations as jest.Mock).mockReturnValue({
      conversations: mockConversations,
      isLoading: false,
      create: mockCreate,
    });

    const { container } = render(<ConversationList />);
    const activeElement = container.querySelector(".bg-blue-50");
    expect(activeElement).toBeInTheDocument();
  });
});
