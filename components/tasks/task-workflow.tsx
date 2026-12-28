"use client";

import { useWorkspace } from "@/lib/store";
import { useState } from "react";
import { ArrowRight, Check, ChevronRight, CirclePause, Link2, Play, RotateCcw, Send } from "lucide-react";
import { nextSteps, steps, type Step, type WorkflowInput } from "@/lib/task-workflow";
import type { Task } from "@/lib/types";
import { TaskSheet } from "./task-sheet";

type Item = Pick<Task, "id" | "title" | "status">;
type Candidate = Item & { context?: string };
const icons = {
  done: Check, skip: CirclePause, start: Play, resume: Play, verify: Send, finish: Check, block: CirclePause,
  wait: Link2, return: RotateCcw, reopen: RotateCcw, drop: CirclePause,
};

export function TaskWorkflow({ task, compact, disabled, candidates, save }: {
  task: Item & Pick<Task, "dependency_reason" | "series_id" | "occurrence_outcome">;
  compact?: boolean;
  disabled: boolean;
  candidates: () => Candidate[];
  save: (input: WorkflowInput) => Promise<void>;
}) {
  const [panel, setPanel] = useState<"choose" | "block" | "wait" | null>(null);
  const [reason, setReason] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const routine = task.series_id && !["Dropped","Completed"].includes(task.status);
  const options: readonly Step[] = task.occurrence_outcome === "Missed" ? [] : !routine ? nextSteps[task.status] : compact
    ? ["done"] : ["done", ...nextSteps[task.status].filter(step => step !== "finish"), "skip"];
  const waiting = task.status === "Blocked" || task.status === "Dependent";
  const current = task.status === "Completed" ? 3 : task.status === "Under verification" ? 2
    : task.status === "To do" ? 0 : 1;
  const matches = panel === "wait" ? candidates().filter(other =>
    other.id !== task.id && other.status !== "Completed" && other.status !== "Dropped" &&
    (other.title + " " + (other.context || "")).toLowerCase().includes(query.trim().toLowerCase())
  ) : [];

  function close() {
    setPanel(null);
    setError("");
    setReason("");
    setQuery("");
  }

  async function take(step: Step, prerequisite?: string) {
    if (disabled) return;
    setError("");
    try {
      await save({ step, from: task.status, reason: step === "block" ? reason.trim() : undefined, prerequisite });
      close();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function actions() {
    return options.map((step, index) => {
      const Icon = icons[step];
      return <button type="button" key={step} disabled={disabled}
        className={index === 0 ? "flow-primary" : "flow-secondary"}
        onClick={() => step === "block" || step === "wait" ? setPanel(step) : void take(step)}>
        <Icon size={16} aria-hidden="true" /><span>{steps[step].label}</span>
      </button>;
    });
  }

  const blockForm = (
      <form className="property-form" onSubmit={e => { e.preventDefault(); void take("block"); }}>
        <label>Reason for blocking
          <textarea autoFocus required disabled={disabled} rows={4} maxLength={2000}
            placeholder="What needs to happen before work can continue?"
            value={reason} onChange={e => setReason(e.target.value)} />
        </label>
        <div className="property-pair">
        <button type="button" className="flow-secondary" disabled={disabled} onClick={close}>Cancel</button>
        <button type="submit" className="flow-primary" disabled={disabled || !reason.trim()}>
          <CirclePause size={16}/> Mark as blocked
        </button>
        </div>
      </form>
  );
  return (
    <div className={compact ? "task-flow compact-flow" : "task-flow full-flow"} role="group" aria-label={task.title}>
      {!compact && !task.series_id && task.status !== "Dropped" && (
        <ol className="flow-track" aria-label="Task progress">
          {["To do", "Working", "Verify", "Done"].map((label, index) => {
            return <li key={label} aria-current={current === index ? "step" : undefined}
              data-reached={index <= current}>{label}</li>;
          })}
        </ol>
      )}
      <span className={compact || task.series_id || waiting || task.status === "Dropped" ? "flow-state" : "sr-only"}
        aria-live="polite">{task.occurrence_outcome || task.status}</span>
      {!compact && waiting && task.dependency_reason &&
        <p className="flow-reason">{task.dependency_reason}</p>}
      <div className="flow-buttons" data-status={compact ? task.status : undefined} hidden={!compact && panel==="block"}>
        {compact && options.length > 1 ? (
          <button type="button" className="flow-primary" disabled={disabled} onClick={() => setPanel("choose")}>
            <span>{task.status === "Under verification" ? "Review work" : "Next step"}</span> <ChevronRight size={16}/>
          </button>
        ) : actions()}
      </div>
      {!panel && error && <p className="error" role="alert">{error}</p>}
      {panel === "block" && !compact ? <div className="property-editor">
        {error && <p className="error" role="alert">{error}</p>}
        {blockForm}
      </div> : panel && (
        <TaskSheet title={panel === "block" ? "What's blocking you?" : panel === "wait" ? "Wait on a task" : "Next step"}
          close={() => { if (!disabled) close(); }}>
          <div className="drawer-body workflow-editor">
            <h3 className="editing-title">{task.title}</h3>
            {error && <p className="error" role="alert">{error}</p>}
            {panel === "choose" && <div className="flow-buttons">{actions()}</div>}
            {panel === "block" && blockForm}
            {panel === "wait" && <>
              <p>Choose the task that needs to finish first.</p>
              <input type="search" className="w-full" placeholder="Find an open task" aria-label="Find an open task"
                value={query} onChange={e => setQuery(e.target.value)} />
              {matches.map(other => (
                <button key={other.id} type="button" className="related-row" disabled={disabled}
                  onClick={() => void take("wait", other.id)}>
                  <span>{other.title}<small>{[other.context, other.status].filter(Boolean).join(" · ")}</small></span>
                  Select <ArrowRight size={16}/>
                </button>
              ))}
              {!matches.length && <p role="status">{query ? "No matching open tasks." : "No other open tasks available."}</p>}
            </>}
          </div>
        </TaskSheet>
      )}
    </div>
  );
}

export function WorkspaceWorkflow({ task, busy, setBusy, refresh, compact }: {
  task: Task;
  busy: boolean;
  setBusy: (value: boolean) => void;
  refresh?: () => Promise<void>;
  compact?: boolean;
}) {
  const command = useWorkspace(s => s.command);
  const data = useWorkspace(s => s.data);
  return <TaskWorkflow task={task} disabled={busy} compact={compact}
    candidates={() => {
      const projects = new Map(data.projects.map(p => [p.id, p.name]));
      return data.tasks.filter(other => !other.depends_on?.includes(task.id)).map(other => ({
        ...other, context: projects.get(other.project_id),
      }));
    }}
    save={async input => {
      setBusy(true);
      try {
        await command({ action: "workflow", id: task.id, ...input });
        await refresh?.();
      } finally { setBusy(false); }
    }}
  />;
}
