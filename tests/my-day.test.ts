import assert from "node:assert/strict";
import { test } from "node:test";
import { myDayState } from "../lib/my-day";
import type { Task } from "../lib/types";

test("My Day carries open tasks forward until removed or completed", () => {
  const task: Parameters<typeof myDayState>[0] = {
    status: "In progress",
    my_days: ["2026-12-09", "2026-12-15"],
    my_day_removals: ["2026-12-12"],
  };
  assert.equal(myDayState(task, "2026-12-08"), null);
  assert.equal(myDayState(task, "2026-12-09"), "planned");
  assert.equal(myDayState(task, "2026-12-11"), "carried");
  assert.equal(myDayState(task, "2026-12-12"), null);
  assert.equal(myDayState(task, "2026-12-13"), null);
  assert.equal(myDayState(task, "2026-12-15"), "planned");
  assert.equal(myDayState(task, "2026-12-16"), "carried");
  for (const status of ["Completed", "Dropped"] satisfies Task["status"][]) {
    assert.equal(myDayState({ ...task, status }, "2026-12-16"), null);
    assert.equal(myDayState({ ...task, status }, "2026-12-15"), "planned");
  }
});
