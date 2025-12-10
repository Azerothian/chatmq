"use client";

import { signIn } from "next-auth/react";

interface LoginButtonProps {
  className?: string;
  children?: React.ReactNode;
  callbackUrl?: string;
}

/**
 * Login button component that redirects to Keycloak login
 */
export function LoginButton({
  className = "",
  children = "Sign In",
  callbackUrl = "/",
}: LoginButtonProps) {
  const handleLogin = () => {
    signIn("keycloak", { callbackUrl });
  };

  return (
    <button
      onClick={handleLogin}
      className={className}
      type="button"
      data-testid="login-button"
    >
      {children}
    </button>
  );
}
