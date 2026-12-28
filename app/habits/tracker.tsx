"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  ListChecks,
  Plus,
  X,
} from "lucide-react";
import { localDay } from "@/lib/types";
import { onDayRefresh } from "@/lib/day-refresh";
import { shiftDate } from "@/lib/recurrence";
import { achieved, daysEnding, stats, streak, type Habit } from "@/lib/habits";
import { Badge, dateText, HabitDialog, Picker, type Panel } from "./controls";

const presets: Partial<Habit>[] = [
  { name: "Drink water", icon: "Water", goal: 8, unit: "cups" },
  { name: "Read", icon: "Read", goal: 10, unit: "pages" },
  { name: "Morning walk", icon: "Walk" },
  { name: "Meditate", icon: "Focus", goal: 10, unit: "min" },
];
const weekday = (day: string) => dateText(day, { weekday: "short" });
const short = (day: string) =>
  dateText(day, { month: "short", day: "numeric" });
const format = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 6 });

function Summary({
  habits,
  days,
  analytics,
  today,
}: {
  habits: Habit[];
  days: string[];
  analytics: boolean;
  today: string;
}) {
  const end = days[days.length - 1];
  const { done, total, percent } = stats(habits, analytics ? days : [end]);
  const [point, setPoint] = useState("");
  // Keep the interactive targets large enough even in the narrow chart.
  const interval = days.length === 7 ? 1 : days.length / 6;
  const bars = Array.from({ length: days.length / interval }, (_, index) => {
    const group = days.slice(index * interval, (index + 1) * interval);
    const day = group[0];
    const label = interval === 1 ? short(day) : short(day) + " – " + short(group[group.length - 1]);
    return { day, label, ...stats(habits, group) };
  });
  const bar = bars.find(b => b.day === point) ?? bars[bars.length - 1];
  return (
    <div className="hb-summary">
      <section className="hb-score">
        <div className="hb-ring">
          <svg viewBox="0 0 110 110" aria-hidden="true">
            <circle cx="55" cy="55" r="47" />
            <circle
              cx="55"
              cy="55"
              r="47"
              pathLength="100"
              strokeDasharray={percent + " 100"}
              opacity={percent ? 1 : 0}
            />
          </svg>
          <b>{total ? percent + "%" : "—"}</b>
        </div>
        <div>
          <h2>
            {analytics
              ? "Completion rate"
              : end === today
                ? "Today’s progress"
                : short(end)}
          </h2>
          <strong>
            {total ? (
              <>
                {done} <span>of {total}</span>
              </>
            ) : (
              "No goals"
            )}
          </strong>
          {total > 0 && (
            <p>{analytics ? "daily goals met" : "habits completed"}</p>
          )}
        </div>
      </section>
      <section className="hb-trend">
        <div className="hb-line">
          <h2>{interval > 1 ? interval + "-day intervals" : analytics ? "Daily completion" : "Last 7 days"}</h2>
          <span>
            {bar.label} ·{" "}
            {bar.total ? bar.done + "/" + bar.total + " met" : "No goals"}
          </span>
        </div>
        <div
          className="hb-bars"
          data-dense={days.length > 7}
          onMouseLeave={() => setPoint("")}
        >
          {bars.map((value) => {
            const day = value.day;
            const label =
              value.label +
              " · " +
              value.done +
              " of " +
              value.total +
              " goals met";
            return (
              <button
                key={day}
                title={label}
                aria-label={label}
                aria-pressed={day === bar.day}
                onFocus={() => setPoint(day)}
                onMouseEnter={() => setPoint(day)}
                onClick={() => setPoint(day)}
              >
                <span>
                  <i style={{ height: value.percent + "%" }} />
                </span>
                {days.length === 7 && (
                  <small>
                    {weekday(day)[0]}
                    <span>{weekday(day).slice(1)}</span>
                  </small>
                )}
              </button>
            );
          })}
        </div>
        {days.length > 7 && (
          <div className="hb-line">
            <small>{short(days[0])}</small>
            <small>{short(end)}</small>
          </div>
        )}
      </section>
    </div>
  );
}

function Breakdown({ habits, days }: { habits: Habit[]; days: string[] }) {
  return (
    <section className="hb-card hb-break">
      <h2>Habit breakdown</h2>
      {habits.map((h) => {
        const { done, total, percent } = stats([h], days);
        const amount = days.reduce((sum, d) => sum + (h.entries[d] ?? 0), 0);
        const run = streak(h, days[days.length - 1]);
        return (
          <div className="hb-result" key={h.id}>
            <div className="hb-name">
              <Badge icon={h.icon} />
              <div>
                <b>{h.name}</b>
                <small>
                  {h.unit
                    ? format(amount) + " " + h.unit + " logged"
                    : done +
                      " yes · " +
                      days.filter((d) => h.entries[d] === 0).length +
                      " no"}
                </small>
              </div>
            </div>
            <div className="hb-rate">
              <div className="hb-line">
                <span>
                  {done} of {total} days
                </span>
                <b>{total ? percent + "%" : "—"}</b>
              </div>
              <div>
                <i style={{ width: percent + "%" }} />
              </div>
            </div>
            <span className="hb-run">
              <Flame size={16} />
              {run} day{run === 1 ? "" : "s"}
            </span>
          </div>
        );
      })}
      <p>
        Streaks count consecutive days meeting the goal through the selected
        date. An unlogged final day keeps the previous streak open.
      </p>
    </section>
  );
}

function Grid({
  habits,
  days,
  today,
  open,
}: {
  habits: Habit[];
  days: string[];
  today: string;
  open: (p: Panel) => void;
}) {
  return (
    <div className="hb-card hb-table">
      <table>
        <thead>
          <tr>
            <th scope="col">Habit</th>
            {days.map((d) => (
              <th key={d} scope="col" data-today={d === today}>
                <span>{d === today ? "Today" : weekday(d)}</span>
                <strong>{Number(d.slice(-2))}</strong>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {habits.map((h) => {
            const run = streak(h, days[days.length - 1]);
            return (
              <tr key={h.id}>
                <th scope="row">
                  <button
                    className="hb-name"
                    aria-label={"Edit " + h.name}
                    onClick={() => open({ kind: "edit", habit: h })}
                  >
                    <Badge icon={h.icon} />
                    <span>
                      <b>{h.name}</b>
                      <small>
                        {h.unit ? h.goal + " " + h.unit : "Yes or no"}
                        {run > 0 && (
                          <em>
                            <Flame size={13} />
                            {run}
                          </em>
                        )}
                      </small>
                    </span>
                  </button>
                </th>
                {days.map((day) => {
                  const amount = h.entries[day];
                  const label =
                    amount === undefined
                      ? "Not logged"
                      : h.unit
                        ? amount + " " + h.unit
                        : amount
                          ? "Yes"
                          : "No";
                  const status =
                    amount === undefined
                      ? "blank"
                      : achieved(h, day)
                        ? "met"
                        : amount
                          ? "partial"
                          : "miss";
                  return (
                    <td key={day} data-today={day === today}>
                      <button
                        className={"hb-cell " + status}
                        title={label}
                        aria-label={
                          h.name + ", " + dateText(day) + ", " + label
                        }
                        onClick={() => open({ kind: "entry", habit: h, day })}
                      >
                        {amount === undefined ? (
                          <Plus size={16} />
                        ) : h.unit ? (
                          <span>{format(amount)}</span>
                        ) : amount ? (
                          <Check size={19} />
                        ) : (
                          <X size={17} />
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

async function readHabits(): Promise<Habit[]> {
  const res = await fetch("/api/habits", { cache: "no-store" });
  if (!res.ok) throw Error("Unable to load habits. Check your connection.");
  return res.json();
}

export function Habits({ analytics = false }: { analytics?: boolean }) {
  const [habits, setHabits] = useState<Habit[]>();
  const [today, setToday] = useState("");
  const [date, setDate] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState("30");
  const [filter, setFilter] = useState("");
  const [columns, setColumns] = useState(7);
  const root = useRef<HTMLDivElement>(null);
  const generation = useRef(0);
  const end = date || today;
  const count = analytics ? Number(period) : columns;

  function open(p: Panel | null) {
    setSaveError("");
    setPanel(p);
  }
  function choose(day: string) {
    setDate(day >= today ? "" : day);
    open(null);
  }
  async function load() {
    const token = ++generation.current;
    try {
      const data = await readHabits();
      if (token === generation.current) {
        setHabits(data);
        setError("");
      }
    } catch {
      if (token === generation.current)
        setError("Unable to load habits. Check your connection.");
    }
  }
  useEffect(
    () =>
      onDayRefresh((day) => {
        setToday(day);
        void load();
      }),
    [],
  );
  useEffect(() => {
    const obs = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setColumns(width < 345 ? 3 : width < 450 ? 4 : width < 590 ? 5 : 7);
    });
    obs.observe(root.current!);
    return () => obs.disconnect();
  }, []);

  async function save(values: Record<string, unknown>) {
    if (!panel || busy || panel.kind === "calendar") return;
    setBusy(true);
    setSaveError("");
    try {
      const body =
        panel.kind === "create"
          ? { ...values, action: "create", day: today }
          : panel.kind === "entry"
            ? { ...values, action: "log", id: panel.habit.id, day: panel.day }
            : { ...values, action: panel.kind, id: panel.habit.id };
      const res = await fetch("/api/habits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw Error((await res.json()).error);
      if (panel.kind === "create") setDate("");
      await load();
      open(null);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Could not save. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const days = end ? daysEnding(end, count) : [];
  const selected = habits?.find((h) => h.id === filter);
  const visible = selected ? [selected] : habits || [];
  return (
    <div className="habits" ref={root}>
      <div className="hb-line hb-heading">
        <h1>{analytics ? "Habit analytics" : "Habits"}</h1>
        {!analytics && (
          <button
            className="hb-btn primary"
            disabled={!habits}
            onClick={() => open({ kind: "create" })}
          >
            <Plus size={18} />
            New habit
          </button>
        )}
      </div>
      <nav className="hb-tabs" aria-label="Habits">
        <Link href="/habits" aria-current={!analytics ? "page" : undefined}>
          <ListChecks size={17} />
          Tracker
        </Link>
        <Link
          href="/habits/analytics"
          aria-current={analytics ? "page" : undefined}
        >
          <ChartNoAxesCombined size={17} />
          Analytics
        </Link>
      </nav>
      {error && (
        <p role="alert">
          {error}{" "}
          <button className="hb-btn" onClick={load}>
            Retry
          </button>
        </p>
      )}
      {!habits && !error && <p role="status">Loading habits…</p>}
      {habits && end && (
        <>
          {analytics && (
            <div className="hb-filters">
              <Picker
                label="Filter by habit"
                value={selected?.id || ""}
                change={setFilter}
                options={[
                  ["", "All habits"],
                  ...habits.map((h): [string, string] => [h.id, h.name]),
                ]}
              />
              <Picker
                label="Date range"
                value={period}
                change={setPeriod}
                options={["7", "30", "90"].map((n) => [n, n + " days"])}
              />
            </div>
          )}
          <Summary
            key={end + count}
            analytics={analytics}
            habits={visible}
            days={analytics ? days : daysEnding(end, 7)}
            today={today}
          />
          <div className="hb-line hb-toolbar">
            <h2>{analytics ? "Selected period" : "Daily check-in"}</h2>
            <div className="hb-dates">
              {end !== today && (
                <button className="hb-now" onClick={() => choose(today)}>
                  Today
                </button>
              )}
              <button
                className="hb-btn square"
                aria-label="Previous period"
                disabled={days[0] <= "1900-01-01"}
                onClick={() => choose(shiftDate(end, -count))}
              >
                <ChevronLeft size={17} />
              </button>
              <button
                className="hb-btn"
                aria-label="Choose dates"
                onClick={() => open({ kind: "calendar" })}
              >
                <CalendarDays size={16} />
                {short(days[0])} – {short(end)}
                {end.slice(0, 4) !== today.slice(0, 4)
                  ? ", " + end.slice(0, 4)
                  : ""}
              </button>
              <button
                className="hb-btn square"
                aria-label="Next period"
                disabled={end === today}
                onClick={() => choose(shiftDate(end, count))}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
          {!habits.length ? (
            <section className="hb-card hb-empty">
              <h2>Start with one habit</h2>
              <p>Choose a starting point or create your own.</p>
              <div>
                {presets.map((p) => (
                  <button
                    key={p.name}
                    className="hb-btn"
                    onClick={() => open({ kind: "create", preset: p })}
                  >
                    <Badge icon={p.icon!} />
                    {p.name}
                  </button>
                ))}
              </div>
              <button
                className="hb-btn primary"
                onClick={() => open({ kind: "create" })}
              >
                <Plus size={17} />
                Create a habit
              </button>
            </section>
          ) : analytics ? (
            <Breakdown habits={visible} days={days} />
          ) : (
            <Grid habits={habits} days={days} today={today} open={open} />
          )}
        </>
      )}
      {panel && (
        <HabitDialog
          panel={panel}
          setPanel={open}
          save={save}
          busy={busy}
          error={saveError}
          today={today}
          end={end}
          choose={choose}
        />
      )}
    </div>
  );
}
