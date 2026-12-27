import type { Task } from "./types";

export const steps = {
  done: { label: "Mark done", to: "Completed" },
  skip: { label: "Skip", to: "Dropped" },
  start: { label: "Start working", to: "In progress" },
  verify: { label: "Send for verification", to: "Under verification" },
  block: { label: "I'm blocked", to: "Blocked" },
  wait: { label: "Wait on a task", to: "Dependent" },
  resume: { label: "Resume work", to: "In progress" },
  return: { label: "Send back to work", to: "In progress" },
  finish: { label: "Mark as done", to: "Completed" },
  reopen: { label: "Reopen task", to: "To do" },
  drop: { label: "Drop task", to: "Dropped" },
} as const;

export type Step = keyof typeof steps;
export type WorkflowInput = {
  step: Step;
  from: Task["status"];
  reason?: string;
  prerequisite?: string;
};

export const nextSteps: Record<Task["status"], readonly Step[]> = {
  "To do": ["start"],
  "In progress": ["verify", "block", "wait"],
  "Under verification": ["finish", "return"],
  Blocked: ["resume"],
  Dependent: ["resume"],
  Completed: ["reopen"],
  Dropped: ["reopen"],
};

export function canTakeStep(status: Task["status"], input: WorkflowInput, recurring = false) {
  if (input.from !== status) return false;
  if (input.step === "done" || input.step === "skip") return recurring && status !== "Completed" && status !== "Dropped";
  if (input.step === "drop") return status !== "Completed" && status !== "Dropped";
  return nextSteps[status].includes(input.step);
}
