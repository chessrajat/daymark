"use client";
import { ReorderableList, ReorderableRow } from "./reorderable-row";
import { Button } from "@/components/ui/button";
import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { ModuleOptions } from "./module-options";
import { DeleteProject } from "./delete-project";

import type { State } from "@/lib/store";
import type { Task } from "@/lib/types";

function isPending(task: Task) {
  return task.status !== "Completed" && task.status !== "Dropped";
}

export function ModuleSidebar({
  s,
  project,
  moduleId,
  setModal,
}: {
  s: State;
  project: import("@/lib/types").Project;
  moduleId?: string;
  setModal: (value: string | null) => void;
}) {
  const modules = s.data.modules.filter((m) => m.project_id === project.id);
  const projectTasks = s.data.tasks.filter((t) => t.project_id === project.id);
  const pendingTasks = projectTasks.filter(isPending);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const listId = useId();
  return (
    <aside className="module-sidebar" aria-label="Project modules">
      <div className="section-heading">
        <h2>Modules</h2>
        <div className="module-heading-actions">
        <Button className="mobile-modules-toggle" variant="ghost" size="sm"
          aria-expanded={mobileExpanded} aria-controls={listId}
          onClick={() => setMobileExpanded((expanded) => !expanded)}>
          {mobileExpanded ? "Hide" : "Browse"} <ChevronDown size={17} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Create module"
          onClick={() => setModal("module")}
        >
          <Plus size={16} />
        </Button>
        <DeleteProject id={project.id} />
        </div>
      </div>
      <div id={listId} className="module-sidebar-list" data-mobile-expanded={mobileExpanded}>
      <Link
        className={"module-link " + (!moduleId ? "selected" : "")}
        href={"/projects/" + project.id}
      >
        All project tasks{" "}
        <span>
          {pendingTasks.length}<span className="sr-only"> pending</span>
        </span>
      </Link>
      <Link
        className={"module-link " + (moduleId === "unfiled" ? "selected" : "")}
        href={"/projects/" + project.id + "/modules/unfiled"}
      >
        No module{" "}
        <span>
          {pendingTasks.filter((t) => !t.module_id).length}<span className="sr-only"> pending</span>
        </span>
      </Link>
      <ReorderableList kind="module">
      {modules.map((m, i) => {
          const items = projectTasks.filter((t) => t.module_id === m.id);
          return (
            <ReorderableRow key={m.id} id={m.id} name={m.name} kind="module"
              first={i === 0} last={i === modules.length - 1}>
            <Link
              className={"module-link " + (moduleId === m.id ? "selected" : "")}
              href={"/projects/" + project.id + "/modules/" + m.id}
            >
              <span className="module-name">
                {m.name}
                <small>
                  {items.filter(isPending).length} pending
                </small>
              </span>
            </Link>
            <ModuleOptions module={m} taskCount={items.length} active={moduleId === m.id} />
            </ReorderableRow>
          );
        })}
      </ReorderableList>
      </div>
    </aside>
  );
}
