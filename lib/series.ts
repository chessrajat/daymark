import type { Pool, PoolClient } from "pg";
import { dayInZone, sameRule, nextOccurrence, shiftDate, type RepeatRule } from "./recurrence";

type Schedule = {
  id: string;
  zone: string;
  rule: RepeatRule;
  anchor: string;
  next_day: string;
  paused: boolean;
  stopped: boolean;
};

const scheduleColumns = "id,zone,rule,anchor::text,next_day::text,paused,stopped";

export async function startSeries(c: PoolClient, taskId: string, repeat: { rule: RepeatRule; zone: string }, start?: string) {
  const { zone, rule } = repeat;
  const today = dayInZone(zone);
  // An existing task is the first occurrence, even when it was already finished today.
  const anchor = start ? nextOccurrence(rule, start, start) : today;
  const next = nextOccurrence(rule, anchor, shiftDate(anchor, 1));
  const series = await c.query(
    `INSERT INTO task_series(project_id,module_id,member_id,team_id,title,description,priority,zone,rule,anchor,next_day)
     SELECT project_id,module_id,member_id,team_id,title,description,priority,$2,$3,$4,$5 FROM tasks WHERE id=$1
     RETURNING id`, [taskId,zone,rule,anchor,next]);
  await c.query("UPDATE tasks SET series_id=$2, occurrence_day=$3, target_date=COALESCE(target_date,$3) WHERE id=$1",
    [taskId, series.rows[0].id, anchor]);
  await c.query(`INSERT INTO my_days(task_id,day) VALUES($1,$2)
    ON CONFLICT(task_id,day) DO UPDATE SET entry_kind='planned'`, [taskId,anchor]);
  return anchor;
}

export async function changeSchedule(c: PoolClient, id: string, operation: "pause" | "resume" | "stop" | RepeatRule) {
  const series = (await c.query<Schedule>("SELECT " + scheduleColumns + " FROM task_series WHERE id=$1 FOR UPDATE", [id])).rows[0];
  if (!series || series.stopped) return false;
  const today = dayInZone(series.zone);
  if (operation === "stop" || operation === "pause") {
    await c.query(operation === "stop" ? "UPDATE task_series SET stopped=true WHERE id=$1" :
      "UPDATE task_series SET paused=true WHERE id=$1", [id]);
  } else if (operation === "resume") {
    const next = nextOccurrence(series.rule, series.anchor, series.next_day > today ? series.next_day : today);
    await c.query("UPDATE task_series SET paused=false, next_day=$2 WHERE id=$1", [id,next]);
  } else if (!sameRule(operation, series.rule)) {
    const anchor = series.anchor > today ? series.anchor : today;
    const next = nextOccurrence(operation, anchor, shiftDate(anchor, 1));
    await c.query("UPDATE task_series SET rule=$2, anchor=$3, next_day=$4 WHERE id=$1", [id,operation,anchor,next]);
  }
  return true;
}

// Lazy catch-up keeps schedules working without a cron process or an open PWA.
// A single transaction advances the cursor and inserts the corresponding history.
export async function syncRecurring(pool: Pool) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(748392)");
    const schedules = await c.query<Schedule>("SELECT " + scheduleColumns + " FROM task_series");
    const dates = new Map<string,string>();
    const todayBySeries = schedules.rows.map(({zone}) => {
      if (!dates.has(zone)) dates.set(zone,dayInZone(zone));
      return dates.get(zone)!;
    });
    if (todayBySeries.length) await c.query(`WITH missed AS (
      UPDATE tasks t SET status='Dropped', occurrence_outcome='Missed', updated_at=now()
      FROM unnest($1::uuid[], $2::date[]) AS s(id,today)
      WHERE t.series_id=s.id AND t.occurrence_day<s.today AND t.status NOT IN ('Completed','Dropped')
      RETURNING t.id
    ) INSERT INTO events(task_id,kind,message) SELECT id,'recurrence','Missed occurrence' FROM missed`,
      [schedules.rows.map(s => s.id),todayBySeries]);
    for (const [index,series] of schedules.rows.entries()) {
      const today = todayBySeries[index];
      if (series.paused || series.stopped || series.next_day > today) continue;
      const days: string[] = [];
      let next = series.next_day;
      while (next <= today) {
        days.push(next);
        next = nextOccurrence(series.rule, series.anchor, shiftDate(next,1));
      }
      await c.query(`WITH added AS (
        INSERT INTO tasks(project_id,module_id,member_id,team_id,title,description,priority,assigned_at,
          series_id,occurrence_day,target_date,status,occurrence_outcome)
        SELECT project_id,module_id,member_id,team_id,title,description,priority,
          CASE WHEN member_id IS NOT NULL OR team_id IS NOT NULL THEN now() END,
          id,d,d,CASE WHEN d<$3 THEN 'Dropped' ELSE 'To do' END,
          CASE WHEN d<$3 THEN 'Missed' END
        FROM task_series CROSS JOIN unnest($2::date[]) d WHERE id=$1
        ON CONFLICT(series_id,occurrence_day) DO NOTHING RETURNING id,occurrence_day
      ), planned AS (
        INSERT INTO my_days(task_id,day) SELECT id,occurrence_day FROM added
      ) INSERT INTO events(task_id,kind,message)
        SELECT id,'task',CASE WHEN occurrence_day<$3 THEN 'Missed occurrence' ELSE 'Recurring task' END FROM added`,
        [series.id,days,today]);
      await c.query("UPDATE task_series SET next_day=$2 WHERE id=$1", [series.id,next]);
    }
    await c.query("COMMIT");
  } catch (error) {
    await c.query("ROLLBACK");
    throw error;
  } finally { c.release(); }
}
