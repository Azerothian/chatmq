"use client";

import { signIn } from "next-auth/react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface LoginButtonProps {
  className?: string;
  children?: React.ReactNode;
  callbackUrl?: string;
}

/**
 * Login button component that redirects to Keycloak login
 */
export function LoginButton({
  className,
  children = "Sign In",
  callbackUrl = "/",
}: LoginButtonProps) {
  const handleLogin = () => {
    signIn("keycloak", { callbackUrl });
  };

  return (
    <Button
      onClick={handleLogin}
      className={cn(className)}
      type="button"
      data-testid="login-button"
    >
      {children}
    </Button>
  );
}
