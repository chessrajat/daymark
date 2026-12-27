"use client";
import { onDayRefresh } from "@/lib/day-refresh";
import { ScheduleList } from "./tasks/repeat";
import { ModuleSidebar } from "./workspace/module-sidebar";
import { Overview } from "./workspace/overview";
import { PeopleTable } from "./workspace/people-table";
import { TaskFilterControls } from "./workspace/task-filter-controls";

import { FilterPanel } from "./ui/filter-panel";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/store";
import { myDayState } from "@/lib/my-day";
import { statuses } from "@/lib/types";
import { Search, ListTodo, Loader2, Plus, Repeat2, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
    router.replace(`${path}?${next}`, { scroll: false });
  }
  const projectId = section === "projects" ? path.split("/")[2] : undefined;
  const moduleId =
    projectId && path.split("/")[3] === "modules"
      ? path.split("/")[4]
      : undefined;
  const revealedTask = useRef<HTMLElement | null>(null);
  const [modal, setModal] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [currentDay, setCurrentDay] = useState("");
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const day = chosenDay ?? currentDay;
  useEffect(() => onDayRefresh(day => {
    setCurrentDay(day);
    void s.refresh();
  }), [s.refresh]);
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
  const selectedStatus = params.get("status") || "not-completed";
  const filterCount = ["assignment", "priority", "age", "project", "module", "status"].filter(key => params.get(key)).length;
  function resetFilters() {
    setQuery("");
    router.replace(scope.size ? path + "?" + scope : path, { scroll: false });
  }
  const tasks = base.filter(
    (t) =>
      (selectedStatus === "all" ||
        (selectedStatus === "not-completed" ? t.status !== "Completed" && t.status !== "Dropped" : t.status === selectedStatus)) &&
      matchesFilters(t, params, s.data.members) &&
      `${t.title} ${t.description}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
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
    <div className="shell" data-workspace={section}>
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
                    "my-day": "My Day",
                    teams: "People & teams",
                  }[section] ||
                  "Projects"}
              </h1>
              {section === "my-day" && day && (
                <p className="day-progress">
                  <time dateTime={day}>{new Date(day + "T00:00:00").toLocaleDateString("en", {
                    weekday: "long", month: "short", day: "numeric",
                  })}</time>
                  <span>{today.filter(task => task.status === "Completed").length} of {today.length} completed</span>
                </p>
              )}
              {project?.description && <p className="subtitle">{project.description}</p>}
            </div>
            {peopleTasks ? <Button asChild variant="outline"><Link href="/teams">Back to teams</Link></Button> : <Button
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
                  tasks={s.data.tasks}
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
                      <h3>No teams yet</h3>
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
                    <div className="section-heading task-heading">
                      <h2>
                        {section === "my-day"
                          ? "Tasks"
                          : module?.name ||
                              (moduleId === "unfiled"
                                ? "Unfiled"
                                : "Tasks")}{" "}
                        <span>{tasks.length}</span>
                      </h2>
                      <div className="toolbar">
                        {section === "my-day" && (
                          <>
                            <input
                              aria-label="Planning date"
                              type="date"
                              value={day}
                              onChange={(e) => setChosenDay(e.target.value || null)}
                            />
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setModal("plan")}
                            >
                              <Plus size={14} />
                              Add existing
                            </Button>
                            <Button variant="outline" className="schedule-list-button" aria-label="Recurring tasks" onClick={() => setModal("schedules")}>
                              <Repeat2 size={18}/><span>Recurring</span>
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="task-tools">
                      <label className="task-search">
                        <Search size={17} aria-hidden="true" />
                        <input type="search" aria-label="Search tasks" placeholder="Search tasks"
                          value={query} onChange={e => setQuery(e.target.value)} />
                      </label>
                      <FilterPanel count={filterCount} reset={resetFilters}>
                        <fieldset className="state-filter">
                          <legend>Task status</legend>
                          {["not-completed", "all", ...statuses].map(value =>
                            <button type="button" key={value} aria-pressed={selectedStatus === value}
                              onClick={() => setFilter("status", value === "not-completed" ? "" : value)}>
                              {value === "not-completed" ? "Open" : value === "all" ? "All" : value}
                            </button>
                          )}
                        </fieldset>
                        <TaskFilterControls s={s} params={params} setFilter={setFilter}
                          showProject={!projectId} showAssignment={!peopleTasks} />
                      </FilterPanel>
                    </div>
                    {selectedStatus !== "not-completed" && (
                      <button className="active-status" onClick={() => setFilter("status", "")}>
                        {selectedStatus === "all" ? "All statuses" : selectedStatus} <span aria-hidden="true">×</span>
                      </button>
                    )}
                    <div className={section === "my-day" ? "task-table my-day-task-table" : "task-table"}
                      onScrollCapture={event => {
                        const row = event.target;
                        if (!(row instanceof HTMLElement) || !row.classList.contains("task-swipe")) return;
                        if (row.scrollLeft > 0) {
                          if (revealedTask.current && revealedTask.current !== row) revealedTask.current.scrollLeft = 0;
                          revealedTask.current = row;
                        } else if (revealedTask.current === row) revealedTask.current = null;
                      }}
                    >
                      <div className="task-row table-head">
                        <span>Task</span>
                        <span className="priority-heading">Priority</span>
                        <span className="assignee-heading">Assignee</span>
                        <span className="due-heading">Due date</span>
                        <span>Next step</span>
                        <span className="sr-only">Actions</span>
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
                              : "No tasks yet"}
                          </h3>
                          {base.length ? <Button variant="outline" onClick={resetFilters}>Clear filters</Button> : <Button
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
                          </Button>}
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              )}
            </>
          )}

        </div>
      </main>
      {modal === "schedules" && <ScheduleList close={() => setModal(null)} showTask={id => setFilter("task",id)} />}
      <CreateModal
        addToMyDay={section === "my-day"}
        kind={modal === "schedules" ? null : modal}
        close={() => setModal(null)}
        projectId={projectId}
        moduleId={module?.id}
        day={day}
      />
    </div>
  );
}
