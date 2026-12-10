"use client";
import { ModuleSidebar } from "./workspace/module-sidebar";
import { Overview } from "./workspace/overview";
import { PeopleTable } from "./workspace/people-table";
import { TaskFilterControls } from "./workspace/task-filter-controls";

import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/store";
import { myDayState } from "@/lib/my-day";
import { localDay, statuses } from "@/lib/types";
import { Leaf, ListTodo, Loader2, Plus, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CreateModal } from "./workspace/create-modal";
import { WorkspaceSidebar } from "./workspace/sidebar";
import { matchesFilters } from "./workspace/task-filters";
import { TaskRow } from "./workspace/task-row";
import { ReorderableList, ReorderableRow } from "./workspace/reorderable-row";
import { WorkspaceTopbar } from "./workspace/topbar";
export function Workspace() {
  const s = useWorkspace((s) => s);
  const path = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const section = path.split("/")[1] || "overview";
  const scope = new URLSearchParams();
  for (const key of ["member", "team"]) {
    const value = params.get(key);
    if (value && value !== "none") scope.set(key, value);
  }
  const peopleTasks = section === "teams" && scope.size > 0;
  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "project") next.delete("module");
    router.push(`/teams?${next}`, { scroll: false });
  }
  const projectId = section === "projects" ? path.split("/")[2] : undefined;
  const moduleId =
    projectId && path.split("/")[3] === "modules"
      ? path.split("/")[4]
      : undefined;
  const [modal, setModal] = useState<string | null>(null);
  const [status, setStatus] = useState("not-completed");
  const [currentDay, setCurrentDay] = useState("");
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const day = chosenDay ?? currentDay;
  useEffect(() => {
    setCurrentDay(localDay());
    const timer = window.setInterval(() => setCurrentDay(localDay()), 30_000);
    void s.refresh();
    return () => window.clearInterval(timer);
  }, []); // store is scoped to this mounted workspace
  const project = s.data.projects.find((p) => p.id === projectId);
  const peopleLabel = s.data.members.find((m) => m.id === scope.get("member"))?.name
    ?? s.data.teams.find((t) => t.id === scope.get("team"))?.name;
  const module = s.data.modules.find(
    (m) => m.id === moduleId && m.project_id === projectId,
  );
  const today = s.data.tasks.filter((t) => myDayState(t, day));
  const base =
    section === "my-day"
      ? today
      : projectId
        ? s.data.tasks.filter(
            (t) =>
              t.project_id === projectId &&
              (!moduleId ||
                (moduleId === "unfiled"
                  ? !t.module_id
                  : t.module_id === moduleId)),
          )
        : peopleTasks
          ? s.data.tasks.filter((t) => matchesFilters(t, scope, s.data.members))
          : s.data.tasks;
  const selectedStatus = peopleTasks ? params.get("status") || "not-completed" : status;
  const tasks = base.filter(
    (t) =>
      (selectedStatus === "all" ||
        (selectedStatus === "not-completed" ? t.status !== "Completed" : t.status === selectedStatus)) &&
      (!peopleTasks || matchesFilters(t, params, s.data.members)) &&
      `${t.title} ${t.description}`
        .toLowerCase()
        .includes(s.search.toLowerCase()),
  );
  if (section === "my-day") {
    const unplaced = Number.MAX_SAFE_INTEGER;
    tasks.sort((a, b) =>
      (a.my_day_positions?.[day] ?? unplaced) - (b.my_day_positions?.[day] ?? unplaced),
    );
  } else if (moduleId) {
    tasks.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  }

  return (
    <div className="shell">
      <WorkspaceSidebar
        s={s}
        section={section}
        projectId={projectId}
        today={today}
        setModal={setModal}
      />{" "}
      <main>
        <WorkspaceTopbar section={section} project={project} />
        <div className="page">
          {section !== "overview" && <div className="page-heading">
            <div>
              <h1>
                {peopleTasks ? (peopleLabel ? `Tasks for ${peopleLabel}` : "Assigned tasks") : project?.name ||
                  {
                    "my-day": "Make room for what matters.",
                    teams: "Good work is a team effort.",
                  }[section] ||
                  "Projects"}
              </h1>
              <p className="subtitle">
                {project?.description ||
                  {
                    "my-day":
                      "A focused plan for your day. One task at a time.",
                    teams: "Keep track of who’s doing what, and for how long.",
                  }[section]}
              </p>
            </div>
            {peopleTasks ? <Button asChild variant="outline"><Link href="/teams">Back to People &amp; teams</Link></Button> : <Button
              onClick={() =>
                setModal(
                  section === "teams"
                    ? "team"
                    : s.data.projects.length
                      ? "task"
                      : "project",
                )
              }
            >
              <Plus size={16} />
              {section === "teams"
                ? "New team"
                : s.data.projects.length
                  ? "New task"
                  : "New project"}
            </Button>}
          </div>}
          {s.error && (
            <div role="alert" className="error">
              {s.error}
              <Button variant="outline" size="sm" onClick={() => s.refresh()}>
                Retry
              </Button>
            </div>
          )}
          {s.loading ? (
            <div className="empty">
              <Loader2 className="animate-spin" />
              Loading your workspace…
            </div>
          ) : (
            <>
              {section === "overview" ? (
                <Overview
                  projects={s.data.projects}
                  today={today}
                  day={currentDay}
                  setModal={setModal}
                />
              ) : section === "teams" && !peopleTasks ? (
                <>
                  <div className="section-heading">
                    <h2>People & workload</h2>
                    <Button
                      variant="outline"
                      onClick={() => setModal("member")}
                    >
                      <Plus size={16} />
                      Add member
                    </Button>
                  </div>
                  <PeopleTable s={s} />
                  {!s.data.teams.length && !s.data.members.length && (
                    <div className="empty">
                      <Users size={30} />
                      <h3>Bring your people into the picture</h3>
                      <p>
                        Create a team, add members, then assign work from any
                        task.
                      </p>
                      <Button onClick={() => setModal("team")}>
                        Create your first team
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className={project ? "project-layout" : ""}>
                  {project && (
                    <ModuleSidebar
                      s={s}
                      project={project}
                      moduleId={moduleId}
                      setModal={setModal}
                    />
                  )}
                  <section className="project-task-content">
                    <div className="section-heading">
                      <h2>
                        {section === "my-day"
                          ? "Your daily focus"
                          : module?.name ||
                              (moduleId === "unfiled"
                                ? "Tasks without a module"
                                : "Tasks")}{" "}
                        <span>{base.length}</span>
                      </h2>
                      <div className="toolbar">
                        {section === "my-day" && (
                          <>
                            <input
                              aria-label="Planning date"
                              type="date"
                              value={day}
                              onChange={(e) => setChosenDay(e.target.value)}
                            />
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setModal("plan")}
                            >
                              <Plus size={14} />
                              Add existing task
                            </Button>
                          </>
                        )}
                        <select
                          aria-label="Filter by status"
                          value={selectedStatus}
                          onChange={(e) =>
                            peopleTasks
                              ? setFilter(
                                  "status",
                                  e.target.value === "not-completed"
                                    ? ""
                                    : e.target.value,
                                )
                              : setStatus(e.target.value)
                          }
                        >
                          <option value="not-completed">Not completed</option>
                          <option value="all">All statuses</option>
                          {statuses.map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    {peopleTasks && (
                      <>
                        <TaskFilterControls
                          s={s}
                          params={params}
                          setFilter={setFilter}
                        />
                        <div className="filter-summary">
                          <span>
                            Showing {tasks.length} of {base.length} tasks
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              s.setSearch("");
                              router.push(`/teams?${scope}`, { scroll: false });
                            }}
                          >
                            Clear filters
                          </Button>
                        </div>
                      </>
                    )}
                    <div className={section === "my-day" ? "task-table my-day-task-table" : "task-table"}>
                      <div className="task-row table-head">
                        <span>Task name</span>
                        <span>Status</span>
                        <span className="assignee-heading">Assigned to</span>
                        <span>Dates</span>
                        <span>Actions</span>
                      </div>
                      {section === "my-day" && tasks.length > 0 ? (
                        <ReorderableList key={day} kind="my-day" day={day} taskIds={tasks.map((t) => t.id)}>
                          {tasks.map((t, index) => (
                            <ReorderableRow key={t.id} id={t.id} name={t.title}
                              first={index === 0} last={index === tasks.length - 1}>
                              <TaskRow task={t} day={day} showDates carried={myDayState(t, day) === "carried"} />
                            </ReorderableRow>
                          ))}
                        </ReorderableList>
                      ) : tasks.map((t) => (
                          <TaskRow key={t.id} task={t} day={day} showDates />
                        ))}
                      {!tasks.length && (
                        <div className="empty">
                          <ListTodo size={30} />
                          <h3>
                            {base.length
                              ? "No matching tasks"
                              : section === "my-day"
                                ? "A little breathing room."
                                : "Ready for a fresh start?"}
                          </h3>
                          <p>
                            {base.length
                              ? "Try another search or status."
                              : section === "my-day"
                                ? "Add tasks from your projects to shape your day."
                                : "Create a task and turn an idea into your next step."}
                          </p>
                          <Button
                            variant="outline"
                            onClick={() =>
                              setModal(
                                section === "my-day"
                                  ? "plan"
                                  : s.data.projects.length
                                    ? "task"
                                    : "project",
                              )
                            }
                          >
                            {section === "my-day"
                              ? "Choose tasks"
                              : s.data.projects.length
                                ? "Create a task"
                                : "Create a project"}
                          </Button>
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              )}
            </>
          )}
          {section !== "overview" && <footer>
            Less noise. More forward motion.
            <Leaf size={13} />
          </footer>}
        </div>
      </main>
      <CreateModal
        addToMyDay={section === "my-day"}
        kind={modal}
        close={() => setModal(null)}
        projectId={projectId}
        moduleId={module?.id}
        day={day}
      />
    </div>
  );
}
