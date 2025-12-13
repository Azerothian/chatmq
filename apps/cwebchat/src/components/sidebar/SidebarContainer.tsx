"use client";

import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";

import { ConversationList } from "@/components/conversations/ConversationList";
import { KBPanel } from "@/components/knowledge-base/KBPanel";
import { ScrollArea } from "@/components/ui/scroll-area";

import { SidebarNav, type SidebarView } from "./SidebarNav";

/**
 * Container component that manages sidebar view state
 * Renders ConversationList or KBPanel based on active view
 * Syncs with URL path to show correct tab when navigating directly
 */
export function SidebarContainer() {
  const pathname = usePathname();
  const [activeView, setActiveView] = useState<SidebarView>(() => {
    // Initialize based on current path
    return pathname?.startsWith("/kb") ? "kb" : "conversations";
  });

  // Sync active view with URL path changes
  useEffect(() => {
    if (pathname?.startsWith("/kb")) {
      setActiveView("kb");
    } else if (pathname?.startsWith("/chat")) {
      setActiveView("conversations");
    }
  }, [pathname]);

  return (
    <div className="flex flex-col h-full bg-background border-r">
      <SidebarNav activeView={activeView} onViewChange={setActiveView} />
      <ScrollArea className="flex-1">
        {activeView === "conversations" ? <ConversationList /> : <KBPanel />}
      </ScrollArea>
    </div>
  );
}
