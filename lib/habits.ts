import { shiftDate } from "./recurrence";

export const icons = [
  "Leaf",
  "Water",
  "Read",
  "Walk",
  "Train",
  "Rest",
  "Focus",
  "Heart",
] as const;
export type Habit = {
  id: string;
  name: string;
  icon: (typeof icons)[number];
  goal: number;
  unit: string | null;
  started: string;
  entries: Record<string, number>;
};

export function daysEnding(end: string, count: number) {
  return Array.from({ length: count }, (_, i) => shiftDate(end, i + 1 - count));
}

export function achieved(habit: Habit, day: string) {
  return habit.entries[day] >= habit.goal;
}

export function streak(habit: Habit, day: string) {
  // A day in progress doesn't break yesterday's streak.
  if (habit.entries[day] === undefined) day = shiftDate(day, -1);
  let length = 0;
  while (achieved(habit, day)) {
    length++;
    day = shiftDate(day, -1);
  }
  return length;
}

export function stats(habits: Habit[], days: string[]) {
  let done = 0,
    total = 0;
  for (const habit of habits) {
    for (const day of days) {
      if (day < habit.started) continue;
      total++;
      if (achieved(habit, day)) done++;
    }
  }
  return { done, total, percent: total ? Math.round((100 * done) / total) : 0 };
}
