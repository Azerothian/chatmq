"use client";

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
    <div className="flex h-screen bg-white">
      <aside className="w-64 border-r bg-gray-50 flex-shrink-0 hidden md:block">
        <SidebarContainer />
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
