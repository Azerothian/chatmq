"use client";

import { useSession } from "next-auth/react";

/**
 * Custom hook for accessing authentication state
 * @returns Authentication state and user information
 */
export function useAuth() {
  const { data: session, status } = useSession();

  return {
    user: session?.user,
    accessToken: session?.accessToken,
    isAuthenticated: status === "authenticated",
    isLoading: status === "loading",
    status,
  };
}
