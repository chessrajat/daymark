"use client";
import { useInstall } from "@/components/pwa/install-provider";
import { LogoutButton } from "@/components/logout-button";
import { Button } from "@/components/ui/button";
import type { Project } from "@/lib/types";
import { ChevronRight, Download, Leaf, Settings } from "lucide-react";
import { Suspense } from "react";
import { WorkspaceSearch } from "./workspace-search";
import Link from "next/link";

const sectionLabels: Record<string, string> = {
  overview: "Overview",
  "my-day": "My Day",
  notes: "Notes",
  habits: "Habits",
  reports: "Reports",
  teams: "People & teams",
  settings: "Settings",
};

export function WorkspaceActions({ inSettings = false }: { inSettings?: boolean }) {
  const { install, installed } = useInstall();
  return (
    <div className="topbar-actions workspace-actions">
      {install && !installed && <Button variant="ghost" size="sm" onClick={() => void install().catch(() => {})}><Download size={15} /> Install Daymark</Button>}
      <Suspense fallback={null}><WorkspaceSearch /></Suspense>
      <Button variant="ghost" size="icon" asChild>
        <Link href="/settings" aria-label="Settings" title="Settings" aria-current={inSettings ? "page" : undefined}>
          <Settings size={18} aria-hidden="true" />
        </Link>
      </Button>
      <LogoutButton />
    </div>
  );
}

export function WorkspaceTopbar({
  section,
  project,
}: {
  section: string;
  project?: Project;
}) {
  return (
    <header className="topbar section-bar">
      <Link className="phone-brand" href="/"><Leaf size={20} />Daymark</Link>
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link href="/">Workspace</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">{project?.name || sectionLabels[section] || "Projects"}</span>
      </nav>
      <WorkspaceActions inSettings={section === "settings"} />
    </header>
  );
}
