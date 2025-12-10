"use client";

import { signOut, useSession } from "next-auth/react";

import { LoginButton } from "./LoginButton";

interface UserMenuProps {
  className?: string;
}

/**
 * User menu component that displays user info and logout button
 * Shows login button if user is not authenticated
 */
export function UserMenu({ className = "" }: UserMenuProps) {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return (
      <div className={className} data-testid="user-menu-loading">
        Loading...
      </div>
    );
  }

  if (!session) {
    return (
      <div className={className}>
        <LoginButton />
      </div>
    );
  }

  const handleLogout = () => {
    signOut({ callbackUrl: "/" });
  };

  return (
    <div className={className} data-testid="user-menu">
      <div className="user-info" data-testid="user-info">
        {session.user.name && (
          <span className="user-name" data-testid="user-name">
            {session.user.name}
          </span>
        )}
        {session.user.email && (
          <span className="user-email" data-testid="user-email">
            {session.user.email}
          </span>
        )}
        {session.user.roles && session.user.roles.length > 0 && (
          <span className="user-roles" data-testid="user-roles">
            Roles: {session.user.roles.join(", ")}
          </span>
        )}
      </div>
      <button
        onClick={handleLogout}
        type="button"
        className="logout-button"
        data-testid="logout-button"
      >
        Sign Out
      </button>
    </div>
  );
}
