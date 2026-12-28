"use client";
import { ReorderableList, ReorderableRow } from "./reorderable-row";
import { APP_VERSION } from "@/version";
import { useWorkspace } from "@/lib/store";
import { type Task } from "@/lib/types";
import {
  FileText,
  CalendarCheck,
  FileBarChart,
  LayoutGrid,
  Leaf,
  Plus,
  Sun,
  Users,
} from "lucide-react";
import Link from "next/link";
const closed = (t: Task) => ["Completed", "Dropped"].includes(t.status);
function useWorkspaceState() {
  return useWorkspace((s) => s);
}
export function WorkspaceSidebar({
  s,
  section,
  projectId,
  today,
  setModal,
}: {
  s: ReturnType<typeof useWorkspaceState>;
  section: string;
  projectId?: string;
  today: Task[];
  setModal: (value: string | null) => void;
}) {
  return (
    <>
      <aside className="sidebar">
        <Link href="/" className="brand">
          <span className="brand-mark">
            <Leaf size={23} />
          </span>
          daymark<span className="brand-dot">.</span>
        </Link>
        <nav>
          {[
            ["overview", "/", "Overview", LayoutGrid],
            ["my-day", "/my-day", "My Day", Sun],
            ["habits", "/habits", "Habits", CalendarCheck],
            ["teams", "/teams", "People & teams", Users],
            ["notes", "/notes", "Notes", FileText],
            ["reports", "/reports", "Reports", FileBarChart],
          ].map(([key, href, label, Icon]) => {
            const I = Icon as typeof Sun;
            return (
              <Link
                key={key as string}
                aria-current={section === key ? "page" : undefined}
                className={`nav-link ${section === key ? "active" : ""}`}
                href={href as string}
              >
                <I size={18} />
                {label as string}
                {key === "my-day" && (
                  <span className="nav-count">
                    {today.filter((t) => !closed(t)).length}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="project-heading">
          <p className="nav-label">PROJECTS</p>
          <button
            aria-label="Create project"
            onClick={() => setModal("project")}
          >
            <Plus size={16} />
          </button>
        </div>
        <nav>
          <ReorderableList kind="project">
          {s.data.projects.map((p, i) => (
            <ReorderableRow key={p.id} id={p.id} name={p.name} kind="project"
              first={i === 0} last={i === s.data.projects.length - 1}>
            <Link
              aria-current={projectId === p.id ? "page" : undefined}
              href={`/projects/${p.id}`}
              className={`nav-link ${projectId === p.id ? "active" : ""}`}
            >
              <span className={`project-dot dot-${i % 4}`} />
              <span className="truncate">{p.name}</span>
            </Link>
            </ReorderableRow>
          ))}
          </ReorderableList>
          {!s.data.projects.length && (
            <p className="sidebar-hint">
              No projects yet
            </p>
          )}
        </nav>
        <div className="sidebar-bottom">
          <span aria-label="App version">Version {APP_VERSION}</span>
        </div>
      </aside>
    </>
  );
}
