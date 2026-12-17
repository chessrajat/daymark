import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import manifest from "../app/manifest";
import { matchesFilters } from "../components/workspace/task-filters";
import type { Task } from "../lib/types";

test("standalone shortcuts and launcher icons are packaged with the app", () => {
  const app = manifest();
  assert.equal(app.display, "standalone");
  assert.equal(app.start_url, "/");
  assert.deepEqual(app.shortcuts?.map(item => item.url), ["/my-day", "/notes/new"]);
  assert.ok(app.icons?.some(icon => icon.purpose === "maskable"));
  for (const icon of app.icons ?? []) {
    const png = readFileSync("public" + icon.src);
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(icon.sizes, png.readUInt32BE(16) + "x" + png.readUInt32BE(20));
  }
});

test("project and My Day filters combine priority, assignment and module", () => {
  const task: Task = {
    id: "1", title: "Review", description: "", project_id: "p", module_id: null,
    priority: "High", status: "To do", target_date: null, dependency_reason: null,
    assigned_at: null, team_id: null, member_id: null, my_days: [],
    created_at: "2026-01-01", updated_at: "2026-01-01",
  };
  const filters = new URLSearchParams("assignment=unassigned&project=p&module=none&priority=High");
  assert.equal(matchesFilters(task, filters, []), true);
  for (const change of [{ team_id: "t" }, { member_id: "m" }, { module_id: "a" }, { priority: "Low" }]) {
    assert.equal(matchesFilters({ ...task, ...change }, filters, []), false);
  }
  assert.equal(matchesFilters(task, new URLSearchParams(), []), true);
});
