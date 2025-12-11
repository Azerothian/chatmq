"use client";

import { LogOut } from "lucide-react";
import { signOut, useSession } from "next-auth/react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { LoginButton } from "./LoginButton";

interface UserMenuProps {
  className?: string;
}

/**
 * User menu component that displays user info and logout button
 * Shows login button if user is not authenticated
 */
export function UserMenu({ className }: UserMenuProps) {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return (
      <div className={cn("flex items-center gap-2", className)} data-testid="user-menu-loading">
        <Skeleton className="h-8 w-8 rounded-full" />
        <Skeleton className="h-4 w-24" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className={cn(className)}>
        <LoginButton />
      </div>
    );
  }

  const handleLogout = () => {
    signOut({ callbackUrl: "/" });
  };

  const initials = session.user.name
    ? session.user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className={cn("flex items-center gap-2", className)} data-testid="user-menu">
          <Avatar className="h-8 w-8">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden md:inline-block text-sm font-medium" data-testid="user-name">
            {session.user.name}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal" data-testid="user-info">
          <div className="flex flex-col space-y-1">
            {session.user.name && (
              <p className="text-sm font-medium leading-none">{session.user.name}</p>
            )}
            {session.user.email && (
              <p className="text-xs leading-none text-muted-foreground" data-testid="user-email">
                {session.user.email}
              </p>
            )}
            {session.user.roles && session.user.roles.length > 0 && (
              <p className="text-xs leading-none text-muted-foreground" data-testid="user-roles">
                {session.user.roles.join(", ")}
              </p>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Button
            variant="ghost"
            className="w-full justify-start cursor-pointer"
            onClick={handleLogout}
            data-testid="logout-button"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Sign Out
          </Button>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
