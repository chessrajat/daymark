import { test } from "node:test";
import assert from "node:assert/strict";
import { canTakeStep, nextSteps, steps, type Step } from "../lib/task-workflow";
import { commandSchema } from "../lib/validation";
import { statusChange } from "../lib/task-status";
import { statuses, type Task } from "../lib/types";

const id = "d4d791cb-7ffd-4016-b68e-15b6e413447d";
const base = { action: "workflow", id, from: "In progress" };

test("work must start before review and verification can return or complete it", () => {
  let status: Task["status"] = "To do";
  for (const step of ["start", "verify", "return", "verify", "finish", "reopen"] as const) {
    assert.ok(canTakeStep(status, { from: status, step }));
    status = steps[step].to;
  }
  assert.equal(status, "To do");
  assert.equal(canTakeStep("In progress", { from: "In progress", step: "finish" }), false);
  assert.equal(canTakeStep("Under verification", { from: "In progress", step: "block" }), false);
});

test("every stage has an available action and no action loops to the same stage", () => {
  for (const from of statuses) {
    assert.ok(nextSteps[from].length);
    for (const step of Object.keys(steps) as Step[]) {
      if (canTakeStep(from, { from, step })) assert.notEqual(steps[step].to, from);
    }
  }
});

test("blocking needs a reason and posting a note preserves it until resume", () => {
  for (const reason of [undefined, "   ", "x".repeat(2001)]) {
    assert.equal(commandSchema.safeParse({ ...base, step: "block", reason }).success, false);
  }
  assert.ok(commandSchema.safeParse({ ...base, step: "block", reason: "Missing access" }).success);
  const blocked = statusChange({ status: "In progress", dependency_reason: null },
    { status: "Blocked", dependency_reason: " Missing access " });
  assert.match(blocked.message, /Blocker: Missing access/);
  const current = { status: blocked.status, dependency_reason: blocked.reason };
  assert.equal(statusChange(current, {}).reason, "Missing access");
  assert.equal(statusChange(current, { status: "In progress" }).reason, null);
});

test("waiting requires an actual other task and actions reject unknown steps", () => {
  for (const prerequisite of [undefined, "bad", id]) {
    assert.equal(commandSchema.safeParse({ ...base, step: "wait", prerequisite }).success, false);
  }
  assert.ok(commandSchema.safeParse({ ...base, step: "wait", prerequisite: "b4d791cb-7ffd-4016-b68e-15b6e413447d" }).success);
  assert.equal(commandSchema.safeParse({ ...base, step: "unknown" }).success, false);
});

test("skip and quick completion require an open recurring occurrence", () => {
  for (const step of ["skip","done"] as const) {
    const input = { from: "To do", step } as const;
    assert.ok(commandSchema.safeParse({...base,...input}).success);
    assert.equal(canTakeStep("To do",input,false),false);
    assert.equal(canTakeStep("To do",input,true),true);
    assert.equal(canTakeStep("Completed",{from:"Completed",step},true),false);
  }
});
