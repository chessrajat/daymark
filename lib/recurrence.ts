export type RepeatRule =
  | { kind: "daily" | "weekdays" }
  | { kind: "weekly"; days: number[] }
  | { kind: "monthly"; date: number }
  | { kind: "custom"; every: number; unit: "days" | "weeks" };

export type Series = {
  id: string;
  title: string;
  project_id: string;
  rule: RepeatRule;
  zone: string;
  next_day: string;
  paused: boolean;
  stopped: boolean;
};

export const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function repeatLabel(rule: RepeatRule) {
  switch (rule.kind) {
    case "daily": return "Daily";
    case "weekdays": return "Weekdays";
    case "weekly": return rule.days.map(day => weekdays[day]).join(", ");
    case "monthly": return "Monthly on day " + rule.date;
    case "custom": return "Every " + rule.every + " " + (rule.every === 1 ? rule.unit.slice(0,-1) : rule.unit);
  }
}

// Use UTC arithmetic on calendar dates, independent of DST or the server zone.
export function shiftDate(day: string, days: number) {
  const value = new Date(day + "T00:00:00Z");
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function nextOccurrence(rule: RepeatRule, anchor: string, earliest: string): string {
  const day = earliest < anchor ? anchor : earliest;
  if (rule.kind === "daily") return day;
  if (rule.kind === "custom") {
    const interval = rule.every * (rule.unit === "weeks" ? 7 : 1);
    const distance = (Date.parse(day) - Date.parse(anchor)) / 86400000;
    return shiftDate(day, (interval - distance % interval) % interval);
  }
  const value = new Date(day + "T00:00:00Z");
  if (rule.kind === "monthly") {
    for (const offset of [0, 1]) {
      const last = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + offset + 1, 0));
      last.setUTCDate(Math.min(rule.date, last.getUTCDate()));
      const result = last.toISOString().slice(0, 10);
      if (result >= day) return result;
    }
  }
  const days = rule.kind === "weekly" ? rule.days : [1,2,3,4,5];
  return shiftDate(day, Math.min(...days.map(d => (7 + d - value.getUTCDay()) % 7)));
}

export function dayInZone(zone: string, now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function sameRule(a: RepeatRule, b: RepeatRule) {
  if (a.kind === "weekly" && b.kind === "weekly") {
    return a.days.length === b.days.length && a.days.every(day => b.days.includes(day));
  }
  if (a.kind === "custom" && b.kind === "custom") return a.every === b.every && a.unit === b.unit;
  if (a.kind === "monthly" && b.kind === "monthly") return a.date === b.date;
  return a.kind === b.kind;
}
