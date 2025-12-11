"use client";

import type { KBDocumentStatus } from "@chatmq/shared";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface KBStatusBadgeProps {
  status: KBDocumentStatus;
  className?: string;
}

/**
 * Visual status indicator for KB documents
 * Shows different colors and icons based on processing status
 */
export function KBStatusBadge({ status, className }: KBStatusBadgeProps) {
  const config = {
    pending: {
      variant: "secondary" as const,
      dotClass: "bg-amber-500",
      label: "Pending",
    },
    processing: {
      variant: "secondary" as const,
      dotClass: "bg-blue-500 animate-pulse",
      label: "Processing",
    },
    ready: {
      variant: "default" as const,
      dotClass: "bg-green-500",
      label: "Ready",
    },
    failed: {
      variant: "destructive" as const,
      dotClass: "bg-red-500",
      label: "Failed",
    },
  };

  const { variant, dotClass, label } = config[status];

  return (
    <Badge
      variant={variant}
      className={cn("gap-1.5", className)}
      data-testid={`kb-status-badge-${status}`}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full", dotClass)} />
      {label}
    </Badge>
  );
}
