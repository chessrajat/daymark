import type { z } from "zod";
import { db } from "./db";
import { statusChange } from "./task-status";
import { canTakeStep, steps } from "./task-workflow";
import type { workflowSchema } from "./validation";

export async function performWorkflow(input: z.infer<typeof workflowSchema>, memberId?: string) {
  const c = await (await db()).connect();
  const { id, step, prerequisite } = input;
  async function reject(error: string, status = 409) {
    await c.query("ROLLBACK");
    return Response.json({ error }, { status });
  }
  try {
    await c.query("BEGIN");
    // Serialize dependency checks with link edits in the workspace route.
    await c.query("SELECT pg_advisory_xact_lock(748392)");
    const task = (await c.query(
      "SELECT title,status,dependency_reason,series_id,occurrence_outcome FROM tasks WHERE id=$1 AND ($2::uuid IS NULL OR member_id=$2) FOR UPDATE",
      [id, memberId ?? null],
    )).rows[0];
    if (!task) return await reject("Task not found.", 404);
    if (task.occurrence_outcome === "Missed" || !canTakeStep(task.status, input, !!task.series_id))
      return await reject("This task has changed. Refresh it to see the next step.");

    let reason = step === "block" ? input.reason : undefined;
    if (step === "wait") {
      const other = (await c.query(
        "SELECT title,status FROM tasks WHERE id=$1 AND ($2::uuid IS NULL OR member_id=$2) FOR UPDATE",
        [prerequisite, memberId ?? null],
      )).rows[0];
      if (!other || ["Completed", "Dropped"].includes(other.status))
        return await reject("Choose an open task you can access.");
      const pair = [id, prerequisite];
      const cycle = await c.query(`WITH RECURSIVE upstream(id) AS (
        SELECT $2::uuid UNION
        SELECT prerequisite_id FROM task_dependencies JOIN upstream ON task_id=upstream.id
      ) SELECT 1 FROM upstream WHERE id=$1`, pair);
      if (cycle.rowCount) return await reject("This would create a circular dependency.");
      const linked = await c.query(
        "INSERT INTO task_dependencies(task_id, prerequisite_id) VALUES($1,$2) ON CONFLICT DO NOTHING", pair);
      if (linked.rowCount) {
        await c.query("INSERT INTO events(task_id,kind,message) VALUES($1,'dependency',$2)",
          [prerequisite, "Blocks: " + task.title]);
        await c.query("UPDATE tasks SET updated_at=now() WHERE id=$1", [prerequisite]);
      }
      reason = "Waiting on a linked task";
    }
    const change = statusChange(task, { status: steps[step].to, dependency_reason: reason });
    await c.query("UPDATE tasks SET status=$2,dependency_reason=$3,occurrence_outcome=$4,updated_at=now() WHERE id=$1",
      [id, change.status, change.reason, step === "skip" ? "Skipped" : null]);
    await c.query("INSERT INTO events(task_id,kind,message) VALUES($1,'status',$2)", [id, step === "skip" ? "Skipped occurrence" : change.message]);
    await c.query("COMMIT");
    return Response.json({ id });
  } catch (error) {
    await c.query("ROLLBACK");
    console.error(error);
    return Response.json({ error: "Could not save this step. Try again." }, { status: 500 });
  } finally {
    c.release();
  }
}
