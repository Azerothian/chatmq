"use client";

import { BookOpen, MessageSquare } from "lucide-react";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type SidebarView = "conversations" | "kb";

interface SidebarNavProps {
  activeView: SidebarView;
  onViewChange: (view: SidebarView) => void;
}

/**
 * Tab navigation for switching between Conversations and Knowledge Base views
 */
export function SidebarNav({ activeView, onViewChange }: SidebarNavProps) {
  return (
    <Tabs value={activeView} onValueChange={(v) => onViewChange(v as SidebarView)} className="w-full">
      <TabsList className="w-full rounded-none border-b bg-transparent h-auto p-0">
        <TabsTrigger
          value="conversations"
          className="flex-1 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent py-3"
          data-testid="sidebar-nav-conversations"
        >
          <MessageSquare className="mr-2 h-4 w-4" />
          Chats
        </TabsTrigger>
        <TabsTrigger
          value="kb"
          className="flex-1 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent py-3"
          data-testid="sidebar-nav-kb"
        >
          <BookOpen className="mr-2 h-4 w-4" />
          Knowledge Base
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
