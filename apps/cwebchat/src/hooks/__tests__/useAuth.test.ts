import { renderHook } from "@testing-library/react";
import { useSession } from "next-auth/react";

import { useAuth } from "../useAuth";

// Mock next-auth
jest.mock("next-auth/react", () => ({
  useSession: jest.fn(),
}));

const mockUseSession = useSession as jest.Mock;

describe("useAuth", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should return loading state", () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: "loading",
    });

    const { result } = renderHook(() => useAuth());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeUndefined();
    expect(result.current.accessToken).toBeUndefined();
    expect(result.current.status).toBe("loading");
  });

  it("should return unauthenticated state", () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: "unauthenticated",
    });

    const { result } = renderHook(() => useAuth());

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeUndefined();
    expect(result.current.accessToken).toBeUndefined();
    expect(result.current.status).toBe("unauthenticated");
  });

  it("should return authenticated state with user data", () => {
    const mockSession = {
      user: {
        id: "user-123",
        name: "John Doe",
        email: "john@example.com",
        roles: ["user", "admin"],
      },
      accessToken: "test-access-token",
      expires: "2024-12-31",
    };

    mockUseSession.mockReturnValue({
      data: mockSession,
      status: "authenticated",
    });

    const { result } = renderHook(() => useAuth());

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toEqual(mockSession.user);
    expect(result.current.accessToken).toBe("test-access-token");
    expect(result.current.status).toBe("authenticated");
  });

  it("should handle session with minimal user data", () => {
    const mockSession = {
      user: {
        id: "user-456",
      },
      expires: "2024-12-31",
    };

    mockUseSession.mockReturnValue({
      data: mockSession,
      status: "authenticated",
    });

    const { result } = renderHook(() => useAuth());

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toEqual({ id: "user-456" });
    expect(result.current.accessToken).toBeUndefined();
  });

  it("should update when session changes", () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: "loading",
    });

    const { result, rerender } = renderHook(() => useAuth());
    expect(result.current.isLoading).toBe(true);

    mockUseSession.mockReturnValue({
      data: {
        user: { id: "user-123" },
        expires: "2024-12-31",
      },
      status: "authenticated",
    });

    rerender();
    expect(result.current.isAuthenticated).toBe(true);
  });

  it("should return all expected properties", () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: "unauthenticated",
    });

    const { result } = renderHook(() => useAuth());

    expect(result.current).toHaveProperty("user");
    expect(result.current).toHaveProperty("accessToken");
    expect(result.current).toHaveProperty("isAuthenticated");
    expect(result.current).toHaveProperty("isLoading");
    expect(result.current).toHaveProperty("status");
  });
});
