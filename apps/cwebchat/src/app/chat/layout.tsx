"use client";

import { ConversationList } from "@/components/conversations/ConversationList";
import { MetricsPanel } from "@/components/metrics/MetricsPanel";

/**
 * Chat layout with conversation sidebar and metrics panel
 */
export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-white">
      <aside className="w-64 border-r bg-gray-50 flex-shrink-0 hidden md:block">
        <ConversationList />
      </aside>
      <main className="flex-1 overflow-hidden">
        {children}
      </main>
      <aside className="w-80 border-l bg-gray-50 flex-shrink-0 hidden lg:block">
        <MetricsPanel />
      </aside>
    </div>
  );
}
