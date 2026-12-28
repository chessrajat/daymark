import { z } from "zod";
import { authGuard } from "@/lib/auth";
import { db } from "@/lib/db";
import { icons } from "@/lib/habits";

const id = z.uuid();
const day = z.iso
  .date()
  .refine(
    (d) =>
      d >= "1900-01-01" &&
      d <= new Date(Date.now() + 14 * 3600000).toISOString().slice(0, 10),
  );
const details = { name: z.string().trim().min(1).max(80), icon: z.enum(icons) };
const amount = z.number().nonnegative().max(1e9);
const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    ...details,
    day,
    unit: z.string().trim().min(1).max(18).nullable(),
    goal: amount.positive(),
  }),
  z.object({
    action: z.literal("edit"),
    id,
    ...details,
    goal: amount.positive(),
  }),
  z.object({ action: z.literal("log"), id, day, amount: amount.nullable() }),
  z.object({ action: z.literal("delete"), id }),
]);

export async function GET(req: Request) {
  const denied = await authGuard(req);
  if (denied) return denied;
  const pool = await db();
  const result = await pool.query(`
    SELECT h.id, h.name, h.icon, h.unit, h.goal,
      least(h.started, min(e.day))::text AS started,
      coalesce(json_object_agg(e.day::text, e.amount) FILTER (WHERE e.day IS NOT NULL), '{}') AS entries
    FROM habits h LEFT JOIN habit_entries e ON h.id=e.habit_id
    GROUP BY h.id ORDER BY h.created_at, h.id`);
  return Response.json(result.rows);
}

export async function POST(req: Request) {
  const denied = await authGuard(req);
  if (denied) return denied;
  const parsed = command.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Check the habit details and date." },
      { status: 400 },
    );
  const c = parsed.data;
  const pool = await db();
  let result;
  switch (c.action) {
    case "create":
      result = await pool.query(
        "INSERT INTO habits(name,icon,unit,goal,started) VALUES($1,$2,$3,$4,$5) RETURNING id",
        [c.name, c.icon, c.unit, c.unit ? c.goal : 1, c.day],
      );
      break;
    case "edit":
      result = await pool.query(
        "UPDATE habits SET name=$2,icon=$3,goal=CASE WHEN unit IS NULL THEN 1 ELSE $4::float8 END WHERE id=$1 RETURNING id",
        [c.id, c.name, c.icon, c.goal],
      );
      break;
    case "delete":
      result = await pool.query("DELETE FROM habits WHERE id=$1 RETURNING id", [
        c.id,
      ]);
      break;
    case "log":
      if (c.amount === null) {
        await pool.query(
          "DELETE FROM habit_entries WHERE habit_id=$1 AND day=$2",
          [c.id, c.day],
        );
        return Response.json({ id: c.id });
      }
      result = await pool.query(
        `INSERT INTO habit_entries(habit_id,day,amount)
        SELECT id,$2::date,$3::float8 FROM habits
        WHERE id=$1 AND (unit IS NOT NULL OR $3::float8 IN (0,1))
        ON CONFLICT (habit_id,day) DO UPDATE SET amount=excluded.amount RETURNING habit_id AS id`,
        [c.id, c.day, c.amount],
      );
  }
  return result.rowCount
    ? Response.json(result.rows[0])
    : Response.json(
        { error: "Habit unavailable or invalid entry. Refresh and try again." },
        { status: 400 },
      );
}
