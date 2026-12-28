import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Dumbbell,
  Footprints,
  Heart,
  Leaf,
  Minus,
  Moon,
  Plus,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { icons, type Habit } from "@/lib/habits";
import { shiftDate } from "@/lib/recurrence";

const glyphs = {
  Leaf,
  Water: Droplet,
  Read: BookOpen,
  Walk: Footprints,
  Train: Dumbbell,
  Rest: Moon,
  Focus: Timer,
  Heart,
};
export function Badge({ icon }: Pick<Habit, "icon">) {
  const Icon = glyphs[icon];
  return (
    <span className={"habit-icon hi-" + icon}>
      <Icon size={19} />
    </span>
  );
}

export function dateText(
  day: string,
  options: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric",
  },
) {
  return new Date(day + "T00:00:00Z").toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

export function Picker({
  options,
  value,
  change,
  label,
}: {
  options: [string, string][];
  value: string;
  change: (id: string) => void;
  label: string;
}) {
  const root = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node))
        root.current.open = false;
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  function close() {
    if (!root.current) return;
    root.current.open = false;
    root.current.querySelector("summary")?.focus();
  }
  return (
    <details
      className="habit-picker"
      ref={root}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          e.currentTarget.open = false;
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <summary className="hb-btn" aria-label={label}>
        <span>{options.find((o) => o[0] === value)?.[1]}</span>
        <ChevronDown size={16} />
      </summary>
      <div>
        {options.map(([id, name]) => (
          <button
            key={id}
            aria-pressed={id === value}
            onClick={() => {
              change(id);
              close();
            }}
          >
            {name}
            {value === id && <Check size={16} />}
          </button>
        ))}
      </div>
    </details>
  );
}

export type Panel =
  | { kind: "create"; preset?: Partial<Habit> }
  | { kind: "edit" | "delete"; habit: Habit }
  | { kind: "entry"; habit: Habit; day: string }
  | { kind: "calendar" };
type Save = (data: Record<string, unknown>) => void;

function Calendar({
  end,
  today,
  choose,
}: {
  end: string;
  today: string;
  choose: (day: string) => void;
}) {
  const [month, setMonth] = useState(end.slice(0, 7) + "-01");
  const next = shiftDate(month, 31).slice(0, 7) + "-01";
  const offset = new Date(month + "T00:00:00Z").getUTCDay();
  return (
    <>
      <div className="hb-line">
        <button
          className="hb-btn square"
          disabled={month === "1900-01-01"}
          aria-label="Previous month"
          onClick={() => setMonth(shiftDate(month, -1).slice(0, 7) + "-01")}
        >
          <ChevronLeft size={18} />
        </button>
        <strong>{dateText(month, { month: "long", year: "numeric" })}</strong>
        <button
          className="hb-btn square"
          aria-label="Next month"
          disabled={next > today}
          onClick={() => setMonth(next)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="hb-calendar">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: 42 }, (_, i) => {
          const day = shiftDate(month, i - offset);
          return day < month || day >= next ? (
            <span key={day} />
          ) : (
            <button
              key={day}
              disabled={day > today}
              aria-label={dateText(day)}
              aria-pressed={day === end}
              aria-current={day === today ? "date" : undefined}
              onClick={() => choose(day)}
            >
              {Number(day.slice(-2))}
            </button>
          );
        })}
      </div>
      <button className="hb-btn" onClick={() => choose(today)}>
        Today
      </button>
    </>
  );
}

function HabitForm({
  initial,
  editing,
  save,
  remove,
}: {
  initial: Partial<Habit>;
  editing: boolean;
  save: Save;
  remove: () => void;
}) {
  const [icon, setIcon] = useState(initial.icon || "Leaf");
  const [measured, setMeasured] = useState(!!initial.unit);
  return (
    <form
      className="hb-stack"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        save({
          name: data.get("name"),
          icon,
          unit: measured ? data.get("unit") : null,
          goal: measured ? Number(data.get("goal")) : 1,
        });
      }}
    >
      <label>
        Habit name
        <input
          required
          name="name"
          pattern=".*\S.*"
          maxLength={80}
          defaultValue={initial.name}
          placeholder="e.g. Morning walk"
        />
      </label>
      <div className="hb-icons">
        {icons.map((item) => (
          <button
            type="button"
            key={item}
            aria-label={item}
            aria-pressed={icon === item}
            onClick={() => setIcon(item)}
          >
            <Badge icon={item} />
          </button>
        ))}
      </div>
      {!editing && (
        <div className="hb-segment">
          {["Yes or no", "Amount"].map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={measured === !!i}
              onClick={() => setMeasured(!!i)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {measured ? (
        <div className="hb-pair">
          <label>
            Daily goal
            <input
              name="goal"
              type="number"
              required
              min="0.001"
              step="any"
              max="1000000000"
              inputMode="decimal"
              defaultValue={initial.goal || 1}
            />
          </label>
          <label>
            Unit
            <input
              required
              name="unit"
              readOnly={editing}
              pattern=".*\S.*"
              maxLength={18}
              placeholder="pages, km, cups"
              defaultValue={initial.unit || ""}
            />
          </label>
        </div>
      ) : (
        <p>Record a yes or no each day.</p>
      )}
      {editing && measured && (
        <p>Changing the goal also updates past completion rates.</p>
      )}
      <button className="hb-btn primary">
        {editing ? "Save changes" : "Create habit"}
      </button>
      {editing && (
        <button type="button" className="hb-btn danger" onClick={remove}>
          <Trash2 size={16} />
          Delete habit
        </button>
      )}
    </form>
  );
}

function Entry({
  habit,
  day,
  save,
}: {
  habit: Habit;
  day: string;
  save: Save;
}) {
  const current = habit.entries[day];
  const [amount, setAmount] = useState(String(current ?? ""));
  const log = (amount: number | null) => save({ amount });
  return (
    <>
      {habit.unit ? (
        <form
          className="hb-stack"
          onSubmit={(e) => {
            e.preventDefault();
            log(Number(amount));
          }}
        >
          <label>
            Amount · Goal {habit.goal} {habit.unit}
            <span className="hb-counter">
              <button
                className="hb-btn square"
                type="button"
                aria-label="Decrease"
                onClick={() =>
                  setAmount(String(Math.max(0, Number(amount) - 1)))
                }
              >
                <Minus size={18} />
              </button>
              <input
                type="number"
                inputMode="decimal"
                aria-label="Amount"
                placeholder="0"
                value={amount}
                required
                min="0"
                step="any"
                max="1000000000"
                onChange={(e) => setAmount(e.target.value)}
              />
              <button
                className="hb-btn square"
                type="button"
                aria-label="Increase"
                onClick={() => setAmount(String(Number(amount) + 1))}
              >
                <Plus size={18} />
              </button>
            </span>
          </label>
          <button className="hb-btn primary">Save amount</button>
        </form>
      ) : (
        <div className="hb-pair">
          <button
            className={current === 1 ? "hb-btn primary" : "hb-btn"}
            aria-pressed={current === 1}
            onClick={() => log(1)}
          >
            <Check size={18} />
            Yes
          </button>
          <button
            className={current === 0 ? "hb-btn negative" : "hb-btn"}
            aria-pressed={current === 0}
            onClick={() => log(0)}
          >
            <X size={18} />
            No
          </button>
        </div>
      )}
      {current !== undefined && (
        <button className="hb-btn" onClick={() => log(null)}>
          Clear entry
        </button>
      )}
    </>
  );
}

export function HabitDialog({
  panel,
  setPanel,
  save,
  busy,
  error,
  today,
  end,
  choose,
}: {
  panel: Panel;
  setPanel: (p: Panel | null) => void;
  save: Save;
  busy: boolean;
  error: string;
  today: string;
  end: string;
  choose: (day: string) => void;
}) {
  const title =
    panel.kind === "entry"
      ? panel.habit.name
      : panel.kind === "calendar"
        ? "Choose an end date"
        : panel.kind === "delete"
          ? "Delete habit?"
          : panel.kind === "edit"
            ? "Edit habit"
            : "New habit";
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) setPanel(null);
      }}
    >
      <DialogContent>
        <DialogTitle className="hb-title">{title}</DialogTitle>
        <DialogDescription
          className={panel.kind === "entry" ? "hb-date" : "sr-only"}
        >
          {panel.kind === "entry"
            ? dateText(panel.day, {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })
            : title}
        </DialogDescription>
        <fieldset disabled={busy} className="hb-stack hb-dialog">
          {panel.kind === "calendar" && (
            <Calendar end={end} today={today} choose={choose} />
          )}
          {(panel.kind === "create" || panel.kind === "edit") && (
            <HabitForm
              initial={
                panel.kind === "create" ? panel.preset || {} : panel.habit
              }
              editing={panel.kind === "edit"}
              save={save}
              remove={() => {
                if (panel.kind === "edit")
                  setPanel({ kind: "delete", habit: panel.habit });
              }}
            />
          )}
          {panel.kind === "entry" && <Entry {...panel} save={save} />}
          {panel.kind === "delete" && (
            <>
              <p>
                This permanently removes “{panel.habit.name}” and all its daily
                entries.
              </p>
              <button className="hb-btn danger" onClick={() => save({})}>
                Delete permanently
              </button>
              <button className="hb-btn" onClick={() => setPanel(null)}>
                Cancel
              </button>
            </>
          )}
          {busy && <span role="status">Saving…</span>}
          {error && <p role="alert">{error}</p>}
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
