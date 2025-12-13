"use client";

import { ConnectionStatus } from "@/components/ConnectionStatus";
import { UserMenu } from "@/components/auth/UserMenu";
import { MetricsPanel } from "@/components/metrics/MetricsPanel";
import { SidebarContainer } from "@/components/sidebar/SidebarContainer";

/**
 * Knowledge Base layout - shares the same structure as chat layout
 */
export default function KBLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <aside className="w-64 border-r flex-shrink-0 flex flex-col">
        <div className="p-4 border-b flex items-center justify-between">
          <h1 className="text-lg font-semibold">ChatMQ</h1>
          <ConnectionStatus />
        </div>
        <div className="flex-1 overflow-hidden">
          <SidebarContainer />
        </div>
        <div className="p-4 border-t">
          <UserMenu />
        </div>
      </aside>
      {/* Main content */}
      <main className="flex-1 overflow-hidden">
        {children}
      </main>
      {/* Metrics panel - hidden on smaller screens */}
      <aside className="w-80 border-l flex-shrink-0 hidden lg:block">
        <MetricsPanel />
      </aside>
    </div>
  );
}
