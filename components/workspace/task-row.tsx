"use client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/store";
import { myDayState } from "@/lib/my-day";
import { isOverdue } from "@/lib/target-date";
import { localDay, priorities, statuses, type Task } from "@/lib/types";
import { CalendarDays, Check, Sun, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useId, useState } from "react";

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
  const [dialog, setDialog] = useState<"dependency" | "delete" | null>(null);
  const [reason, setReason] = useState("");
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const descriptionId = useId();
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
  return (
    <div className={carried ? "task-carried" : undefined}>
      <div className="task-row">
        <div className="task-name">
          <span className={`task-circle ${t.status === "Completed" ? "done" : ""}`} aria-hidden="true">
            {t.status === "Completed" && <Check size={12} />}
          </span>
          <div className="task-name-content">
            <Link href={`/tasks/${t.id}?from=${encodeURIComponent(path + (params.size ? "?" + params.toString() : ""))}`}>
              <strong>{t.title}</strong>
            </Link>
            {carried && <span className="sr-only">Carried over from an earlier day</span>}
            <small className="task-meta">
              <span>{projectName} · {moduleName || "No module"}</span>
              <select
                className={`task-chip task-priority-${t.priority.toLowerCase()}`}
                aria-label={`Priority for ${t.title}`}
                disabled={busy}
                value={t.priority}
                onChange={(event) => void run({ action: "set_priority", id: t.id, priority: event.target.value })}
              >
                {priorities.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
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
        <select
          className={`badge task-list-status status-${t.status.toLowerCase().replaceAll(" ", "-")}`}
          aria-label={`Status for ${t.title}`}
          value={t.status}
          disabled={busy}
          onChange={(event) => {
            const status = event.target.value as Task["status"];
            if (status === "Dependent") {
              setReason(t.dependency_reason || "");
              setError("");
              setDialog("dependency");
            } else void run({ action: "status", id: t.id, status });
          }}
        >
          {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
        <span className="assignee">
          {s.data.members.find((m) => m.id === t.member_id)?.name ||
            s.data.teams.find((m) => m.id === t.team_id)?.name || (
              <span className="muted">Unassigned</span>
            )}
        </span>
        {showDates && (
          <div className="task-dates">
            <div>Created: <time dateTime={t.created_at}>{localDay(new Date(t.created_at))}</time></div>
            <div className={overdue ? "task-date-overdue" : undefined}>
              {t.target_date ? <>Target: <time dateTime={t.target_date}>{t.target_date}</time></> : (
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
        <div className="task-row-actions">
        <Button
          aria-label={
            inMyDay ? "Remove from My Day" : "Add to My Day"
          }
          size="icon"
          variant="ghost"
          disabled={busy || !day}
          className={
            inMyDay ? "text-amber-600 bg-amber-50" : ""
          }
          onClick={() =>
            run({
              action: "day",
              id: t.id,
              day,
              included: !inMyDay,
            })
          }
        >
          <Sun size={17} />
        </Button>
        <Button size="icon" variant="ghost" className="task-delete-button"
          aria-label={`Delete ${t.title}`} title="Delete task" disabled={busy}
          onClick={() => { setError(""); setDialog("delete"); }}>
          <Trash2 size={16} aria-hidden="true" />
        </Button>
        </div>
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
      <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open && !busy) setDialog(null); }}>
        <DialogContent>
          <DialogTitle className="text-xl font-semibold">
            {dialog === "delete" ? "Delete task?" : "Set task as dependent"}
          </DialogTitle>
          <DialogDescription className="my-4 text-sm text-stone-500">
            {dialog === "delete" ? `Permanently delete “${t.title}” and its updates, attachments, and My Day entries? This cannot be undone.` :
              "Explain who or which task you are waiting on and why."}
          </DialogDescription>
          <form className="form-stack" onSubmit={async (event) => {
            event.preventDefault();
            if (busy || !dialog) return;
            const saved = await run(dialog === "delete" ? { action: "delete_task", id: t.id } :
              { action: "status", id: t.id, status: "Dependent", dependency_reason: reason });
            if (saved) setDialog(null);
          }}>
            {dialog === "dependency" && <label>
              Dependency reason
              <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} required disabled={busy} />
            </label>}
            {error && <p role="alert" className="error">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog(null)}>Cancel</Button>
              <Button disabled={busy || (dialog === "dependency" && !reason.trim())}
                className={dialog === "delete" ? "bg-red-700 hover:bg-red-800" : undefined}>
                {busy ? "Saving…" : dialog === "delete" ? "Delete task" : "Update status"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
