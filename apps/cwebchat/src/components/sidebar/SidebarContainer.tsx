"use client";

import { useState } from "react";

import { ConversationList } from "@/components/conversations/ConversationList";
import { KBPanel } from "@/components/knowledge-base/KBPanel";
import { ScrollArea } from "@/components/ui/scroll-area";

import { SidebarNav, type SidebarView } from "./SidebarNav";

/**
 * Container component that manages sidebar view state
 * Renders ConversationList or KBPanel based on active view
 */
export function SidebarContainer() {
  const [activeView, setActiveView] = useState<SidebarView>("conversations");

  return (
    <div className="flex flex-col h-full bg-background border-r">
      <SidebarNav activeView={activeView} onViewChange={setActiveView} />
      <ScrollArea className="flex-1">
        {activeView === "conversations" ? <ConversationList /> : <KBPanel />}
      </ScrollArea>
    </div>
  );
}
