"use client";
import { WorkspaceWorkflow } from "../tasks/task-workflow";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/store";
import { myDayState } from "@/lib/my-day";
import { isOverdue } from "@/lib/target-date";
import { localDay, priorities, type Task } from "@/lib/types";
import { CalendarDays, Ellipsis, Sun, Trash2, UserRound, Repeat2, SkipForward } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useId, useRef, useState } from "react";

export function TaskRow({
  task: t,
  day,
  showDates = false,
  carried = false,
}: {
  task: Task;
  day: string;
  showDates?: boolean;
  carried?: boolean;
}) {
  const s = useWorkspace((s) => s);
  const path = usePathname();
  const params = useSearchParams();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const descriptionId = useId();
  const actionsId = useId();
  const swipe = useRef<HTMLDivElement>(null);
  const href = path + "?" + new URLSearchParams({ ...Object.fromEntries(params), task: t.id });
  const inMyDay = !!myDayState(t, day);
  const projectName = s.data.projects.find((p) => p.id === t.project_id)?.name;
  const moduleName = s.data.modules.find((module) => module.id === t.module_id)?.name;
  const overdue = isOverdue(t.target_date, t.status, localDay());
  const run = async (body: unknown) => {
    setBusy(true);
    setError("");
    try {
      await s.command(body);
      setError("");
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  function askToDelete() {
    if (swipe.current) swipe.current.scrollLeft = 0;
    setError("");
    setDialog(true);
  }
  function toggleDay() {
    if (swipe.current) swipe.current.scrollLeft = 0;
    if (series) {
      if (canSkip) void run({action:"workflow",id:t.id,from:t.status,step:"skip"});
      return;
    }
    void run({ action: "day", id: t.id, day, included: !inMyDay });
  }
  const series = s.data.series?.find(r => r.id === t.series_id);
  const canSkip = !!series && !["Dropped","Completed"].includes(t.status);
  const priorityControl = (
              <select
                className={`task-chip task-priority-${t.priority.toLowerCase()}`}
                aria-label={`Priority for ${t.title}`}
                disabled={busy}
                value={t.priority}
                onChange={(event) => void run({ action: "set_priority", id: t.id, priority: event.target.value })}
              >
                {priorities.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
  );
  const due = t.target_date && new Date(t.target_date + "T00:00:00").toLocaleDateString(undefined, {
    month: "short", day: "numeric", ...(t.target_date.slice(0,4) !== localDay().slice(0,4) ? {year:"numeric"} : {}),
  });
  const context = [
    !path.startsWith("/projects/") && projectName,
    moduleName,
    t.priority === "High" && "High priority",
    t.occurrence_outcome || t.status,
    due,
  ].filter(Boolean).join(" · ");
  return (
    <div className={carried ? "task-carried" : undefined}>
      <div className="task-swipe" ref={swipe}>
      <div className="task-row">
        {showDates && (
          <Link scroll={false} href={href} className="mobile-task-link">
            <strong>{series && <Repeat2 size={16} aria-label="Recurring task"/>}{t.title}</strong>
            {carried && <span className="sr-only">Carried over from an earlier day</span>}
            <span>{context}{overdue && <b> · Overdue</b>}</span>
          </Link>
        )}
        <div className="task-name">
          <div className="task-name-content">
            <Link scroll={false} href={href}>
              <strong>{series && <Repeat2 size={16} aria-label="Recurring task"/>}{t.title}</strong>
            </Link>
            {carried && <span className="sr-only">Carried over from an earlier day</span>}
            <small className="task-meta">
              {showDates ? <span className="row-stage">{t.occurrence_outcome || t.status}</span> : priorityControl}
              {(!path.startsWith("/projects/") || moduleName) && (
                <span>{[!path.startsWith("/projects/") && projectName, moduleName].filter(Boolean).join(" · ")}</span>
              )}
              {t.description.trim() && (
                <button type="button" className="task-chip" aria-expanded={descriptionOpen}
                  aria-controls={descriptionId} onClick={() => setDescriptionOpen(!descriptionOpen)}>
                  {descriptionOpen ? "Hide description" : "View description"}
                </button>
              )}
            </small>
            {!showDates && t.target_date && (
              <small className={overdue ? "target-date overdue" : "target-date"}>
                Target: {t.target_date}{overdue && " - Overdue"}
              </small>
            )}
          </div>
        </div>
        {showDates && priorityControl}
        <span className="assignee">
          <UserRound size={14} aria-hidden="true" />
          {s.data.members.find((m) => m.id === t.member_id)?.name ||
            s.data.teams.find((m) => m.id === t.team_id)?.name || (
              <span className="muted">Unassigned</span>
            )}
        </span>
        {showDates && (
          <div className="task-dates">

            <div className={overdue ? "task-date-overdue" : undefined}>
              {t.target_date ? <time dateTime={t.target_date} title={t.target_date}><CalendarDays size={16}/>{t.target_date === localDay() ? "Today" : due}</time> : (
                <label className="task-chip task-date-action">
                  <CalendarDays size={12} aria-hidden="true" />
                  Set target
                  <input type="date" className="update-date-picker" min={localDay()} max="9999-12-31"
                    aria-label={`Set target date for ${t.title}`} disabled={busy}
                    onClick={(event) => {
                      try { event.currentTarget.showPicker(); } catch { /* Use the native date control. */ }
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        try {
                          event.currentTarget.showPicker();
                          event.preventDefault();
                        } catch { /* Keep the native keyboard behavior. */ }
                      }
                    }}
                    onChange={async (event) => {
                      const input = event.currentTarget;
                      if (input.value && input.validity.valid) {
                        const saved = await run({ action: "set_target_date", id: t.id, target_date: input.value });
                        if (!saved) input.value = "";
                      }
                    }}
                  />
                </label>
              )}
              {overdue && <span className="sr-only"> (overdue)</span>}
            </div>
          </div>
        )}
        <WorkspaceWorkflow task={t} compact busy={busy} setBusy={setBusy} />
        <div className="task-row-actions">
        {series ? (canSkip && <Button variant="ghost" size="icon" aria-label="Skip occurrence" title="Skip occurrence" disabled={busy} onClick={toggleDay}><SkipForward size={18}/></Button>) : <Button
          aria-label={
            inMyDay ? "Remove from My Day" : "Add to My Day"
          }
          size="icon"
          variant="ghost"
          disabled={busy || !day}
          className={
            inMyDay ? "text-amber-600 bg-amber-50" : ""
          }
          onClick={toggleDay}
        >
          <Sun size={18} />
        </Button>}
        <button className="row-more" aria-label={`More actions for ${t.title}`} popoverTarget={actionsId}
          onClick={event => {
            const rect = event.currentTarget.getBoundingClientRect();
            const popup = document.getElementById(actionsId);
            if (!popup) return;
            popup.style.right = Math.max(8, innerWidth - rect.right) + "px";
            popup.style.top = (rect.bottom + 240 > innerHeight ? Math.max(8, rect.top - 168) : rect.bottom + 4) + "px";
          }}>
          <Ellipsis size={20} />
        </button>
        <div id={actionsId} popover="auto" className="row-popup">
          <Link scroll={false} href={href}
            onClick={event => event.currentTarget.parentElement?.hidePopover()}>Open task</Link>
          {showDates && (!series || canSkip) && <button className="mobile-day-action" disabled={busy || !day} onClick={event => {
            event.currentTarget.parentElement?.hidePopover();
            toggleDay();
          }}>{series ? <SkipForward size={16}/> : <Sun size={16}/>}{series ? "Skip occurrence" : inMyDay ? "Remove from My Day" : "Add to My Day"}</button>}
          <button className="delete-task" disabled={busy} onClick={event => {
            event.currentTarget.parentElement?.hidePopover();
            askToDelete();
          }}><Trash2 size={16}/>Delete task</button>
        </div>
        </div>
      </div>
      {showDates && <div className="swipe-actions">
        {(!series || canSkip) && <button type="button" aria-label={series ? "Skip occurrence" : inMyDay ? "Remove from My Day" : "Add to My Day"} tabIndex={-1} disabled={busy || !day} onClick={toggleDay}>
          {series ? <SkipForward size={20}/> : <Sun size={20}/>}{series ? "Skip" : inMyDay ? "Remove from My Day" : "Add to My Day"}
        </button>}
        <button type="button" tabIndex={-1} disabled={busy} onClick={askToDelete}>
          <Trash2 size={20}/>Delete
        </button>
      </div>}
      </div>
      {t.description.trim() && (
        <div id={descriptionId} className="task-description-preview" hidden={!descriptionOpen}
          tabIndex={descriptionOpen ? 0 : undefined} role="region" aria-label={`Description for ${t.title}`}>
          {t.description}
        </div>
      )}
      {!dialog && error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <Dialog open={dialog} onOpenChange={(open) => { if (!open && !busy) setDialog(false); }}>
        <DialogContent>
          <DialogTitle className="text-xl font-semibold">
            {series ? "Delete this occurrence?" : "Delete task?"}
          </DialogTitle>
          <DialogDescription className="my-4 text-sm text-stone-500">
            {`Permanently delete “${t.title}” and its updates, attachments, and My Day entries? This cannot be undone.`}
            {series && " Other occurrences will stay on the schedule."}
          </DialogDescription>
          <form className="form-stack" onSubmit={async (event) => {
            event.preventDefault();
            if (busy || !dialog) return;
            const saved = await run({ action: "delete_task", id: t.id });
            if (saved) setDialog(false);
          }}>
            {error && <p role="alert" className="error">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog(false)}>Cancel</Button>
              <Button disabled={busy} className="bg-red-700 hover:bg-red-800">
                {busy ? "Deleting…" : "Delete task"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
