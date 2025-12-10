import { render, screen, fireEvent } from "@testing-library/react";
import { signOut, useSession } from "next-auth/react";

import { UserMenu } from "../UserMenu";

// Mock next-auth
jest.mock("next-auth/react", () => ({
  signOut: jest.fn(),
  useSession: jest.fn(),
}));

const mockUseSession = useSession as jest.Mock;
const mockSignOut = signOut as jest.Mock;

describe("UserMenu", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should show loading state", () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: "loading",
    });

    render(<UserMenu />);
    expect(screen.getByTestId("user-menu-loading")).toHaveTextContent(
      "Loading..."
    );
  });

  it("should show login button when not authenticated", () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: "unauthenticated",
    });

    render(<UserMenu />);
    expect(screen.getByTestId("login-button")).toBeInTheDocument();
  });

  it("should display user info when authenticated", () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "user-123",
          name: "John Doe",
          email: "john@example.com",
          roles: ["user", "admin"],
        },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    render(<UserMenu />);
    expect(screen.getByTestId("user-menu")).toBeInTheDocument();
    expect(screen.getByTestId("user-name")).toHaveTextContent("John Doe");
    expect(screen.getByTestId("user-email")).toHaveTextContent(
      "john@example.com"
    );
    expect(screen.getByTestId("user-roles")).toHaveTextContent(
      "Roles: user, admin"
    );
  });

  it("should display logout button when authenticated", () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "user-123",
          name: "John Doe",
          email: "john@example.com",
        },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    render(<UserMenu />);
    expect(screen.getByTestId("logout-button")).toBeInTheDocument();
  });

  it("should call signOut when logout button is clicked", () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "user-123",
          name: "John Doe",
          email: "john@example.com",
        },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    render(<UserMenu />);
    const logoutButton = screen.getByTestId("logout-button");
    fireEvent.click(logoutButton);

    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: "/" });
  });

  it("should handle user without name", () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "user-123",
          email: "john@example.com",
        },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    render(<UserMenu />);
    expect(screen.queryByTestId("user-name")).not.toBeInTheDocument();
    expect(screen.getByTestId("user-email")).toBeInTheDocument();
  });

  it("should handle user without email", () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "user-123",
          name: "John Doe",
        },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    render(<UserMenu />);
    expect(screen.getByTestId("user-name")).toBeInTheDocument();
    expect(screen.queryByTestId("user-email")).not.toBeInTheDocument();
  });

  it("should handle user without roles", () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "user-123",
          name: "John Doe",
          email: "john@example.com",
        },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    render(<UserMenu />);
    expect(screen.queryByTestId("user-roles")).not.toBeInTheDocument();
  });

  it("should handle user with empty roles array", () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "user-123",
          name: "John Doe",
          email: "john@example.com",
          roles: [],
        },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    render(<UserMenu />);
    expect(screen.queryByTestId("user-roles")).not.toBeInTheDocument();
  });

  it("should apply custom className", () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "user-123",
          name: "John Doe",
        },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    render(<UserMenu className="custom-menu-class" />);
    const menu = screen.getByTestId("user-menu");
    expect(menu).toHaveClass("custom-menu-class");
  });

  it("should display single role correctly", () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "user-123",
          name: "John Doe",
          roles: ["admin"],
        },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    render(<UserMenu />);
    expect(screen.getByTestId("user-roles")).toHaveTextContent("Roles: admin");
  });

  it("should display multiple roles correctly", () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "user-123",
          name: "John Doe",
          roles: ["user", "admin", "moderator"],
        },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    render(<UserMenu />);
    expect(screen.getByTestId("user-roles")).toHaveTextContent(
      "Roles: user, admin, moderator"
    );
  });
});
