import { render, screen, fireEvent } from "@testing-library/react";
import { NewConversationButton } from "../NewConversationButton";

describe("NewConversationButton", () => {
  it("should render the button", () => {
    const mockOnClick = jest.fn();
    render(<NewConversationButton onClick={mockOnClick} />);
    expect(screen.getByText("New Chat")).toBeInTheDocument();
  });

  it("should call onClick when clicked", () => {
    const mockOnClick = jest.fn();
    render(<NewConversationButton onClick={mockOnClick} />);

    const button = screen.getByText("New Chat");
    fireEvent.click(button);

    expect(mockOnClick).toHaveBeenCalledTimes(1);
  });

  it("should have proper aria-label", () => {
    const mockOnClick = jest.fn();
    render(<NewConversationButton onClick={mockOnClick} />);

    const button = screen.getByLabelText("Create new conversation");
    expect(button).toBeInTheDocument();
  });

  it("should have proper styling classes", () => {
    const mockOnClick = jest.fn();
    const { container } = render(<NewConversationButton onClick={mockOnClick} />);

    const button = container.querySelector("button");
    expect(button).toHaveClass("bg-blue-600");
    expect(button).toHaveClass("text-white");
  });
});
