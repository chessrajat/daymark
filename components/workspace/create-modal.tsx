"use client";
import { RepeatFields, schedule } from "../tasks/repeat";
import type { RepeatRule } from "@/lib/recurrence";
import { localDay } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useWorkspace } from "@/lib/store";
import { type Task } from "@/lib/types";
import { Loader2, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { TaskRow } from "./task-row";
const closed = (t: Task) => ["Completed", "Dropped"].includes(t.status);
export function CreateModal({
  kind,
  close,
  projectId,
  moduleId,
  day,
  addToMyDay = false,
}: {
  kind: string | null;
  close: () => void;
  projectId?: string;
  moduleId?: string;
  day: string;
  addToMyDay?: boolean;
}) {
  const s = useWorkspace((s) => s);
  const [repeat,setRepeat] = useState<RepeatRule | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [chosenProject, setChosenProject] = useState(projectId || "");
  const [chosenModule, setChosenModule] = useState(moduleId || "");
  useEffect(() => {
    setError("");
    setRepeat(null);
    setChosenProject(projectId || s.data.projects[0]?.id || "");
    setChosenModule(moduleId || "");
  }, [kind, projectId, moduleId]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await s.command({
        action: kind,
        ...f,
        ...(kind === "module" ? { project_id: projectId } : {}),
        ...(kind === "task" ? { ...(addToMyDay ? { day } : {}), ...(repeat ? { repeat:schedule(repeat) } : {}), module_id: chosenModule || null, member_id: f.member_id || null, target_date: f.target_date || null } : {}),
        ...(kind === "member" ? { team_id: f.team_id || null } : {}),
      });
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={!!kind}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent>
        <DialogTitle className="text-xl font-semibold">
          {kind === "plan"
            ? "Add to My Day"
            : `Create ${kind === "member" ? "a member" : `a ${kind}`}`}
        </DialogTitle>
        <DialogDescription className={kind === "plan" ? "mt-2 mb-4 text-sm text-stone-500" : "sr-only"}>
          {kind === "plan" ? `Select the sun to add or remove a task for ${day}.` : `New ${kind} details`}
        </DialogDescription>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {kind === "plan" ? (
          <div className="plan-list">
            {s.data.tasks
              .filter((t) => !t.series_id && (!closed(t) || t.my_days.includes(day)))
              .map((t) => (
                <TaskRow key={t.id} task={t} day={day} />
              ))}
            {!s.data.tasks.length && <p>Create a project and a task first.</p>}
          </div>
        ) : (
          <form onSubmit={submit} className="form-stack mt-5">
            <label>
              {kind === "task" ? "Task title" : "Name"}
              <input
                name={kind === "task" ? "title" : "name"}
                required
                maxLength={200}
                placeholder={
                  kind === "project"
                    ? "e.g. Website refresh"
                    : kind === "task"
                      ? "What needs to get done?"
                      : "Give it a name"
                }
              />
            </label>
            {(kind === "task" || kind === "project") && (
              <label>
                Description
                <textarea
                  name="description"
                  maxLength={10000}
                  placeholder="A little context goes a long way…"
                  rows={3}
                />
              </label>
            )}
            {kind === "task" && (
              <>
                <div className="grid grid-cols-2 gap-4 [&>label]:min-w-0 [&_select]:w-full [&_select]:min-w-0">
                  <label>
                    Project
                    <select
                      name="project_id"
                      value={chosenProject}
                      onChange={(e) => {
                        setChosenProject(e.target.value);
                        setChosenModule("");
                      }}
                      required
                    >
                      {s.data.projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Module
                    <select
                      name="module_id"
                      value={chosenModule}
                      onChange={(e) => setChosenModule(e.target.value)}
                    >
                      <option value="">No module</option>
                      {s.data.modules
                        .filter((m) => m.project_id === chosenProject)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Priority
                    <select name="priority" defaultValue="Medium">
                      {["Low", "Medium", "High"].map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Assignee (optional)
                    <select name="member_id" defaultValue="">
                      <option value="">Unassigned</option>
                      {s.data.members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <RepeatFields value={repeat} change={setRepeat} start={addToMyDay && day || localDay()} optional />
                <label>
                  {repeat ? "First due date (optional)" : "Due date (optional)"}
                  <input type="date" name="target_date" max="9999-12-31" />
                </label>
              </>
            )}
            {kind === "member" && (
              <label>
                Team
                <select name="team_id">
                  <option value="">Independent member</option>
                  {s.data.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Button disabled={busy}>
              {busy ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Plus size={16} />
              )}
              Create {kind}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
