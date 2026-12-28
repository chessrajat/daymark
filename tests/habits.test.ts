import assert from "node:assert/strict";
import { test } from "node:test";
import { daysEnding, stats, streak, type Habit } from "../lib/habits";

const habit: Habit = {
  name: "Water",
  id: "1",
  goal: 4,
  icon: "Water",
  started: "2024-02-28",
  unit: "cups",
  entries: { "2024-02-28": 4, "2024-02-29": 5, "2024-03-02": 0 },
};

test("daily goals exclude days before tracking, including leap days", () => {
  const days = daysEnding("2024-03-01", 4);
  assert.deepEqual(days, [
    "2024-02-27",
    "2024-02-28",
    "2024-02-29",
    "2024-03-01",
  ]);
  assert.deepEqual(stats([habit], days), { done: 2, total: 3, percent: 67 });
  assert.equal(stats([], days).percent, 0);
});

test("blank today keeps a streak, explicit zero and missed dates break it", () => {
  assert.equal(streak(habit, "2024-03-01"), 2);
  assert.equal(
    streak(
      { ...habit, entries: { ...habit.entries, "2024-03-01": 0 } },
      "2024-03-01",
    ),
    0,
  );
  assert.equal(streak(habit, "2024-03-03"), 0);
});

test("yes and measured goals count once each, partial progress stays incomplete", () => {
  const yes: Habit = {
    ...habit,
    goal: 1,
    unit: null,
    entries: { "2024-02-29": 1, "2024-02-28": 0 },
  };
  assert.equal(stats([habit, yes], daysEnding("2024-02-29", 2)).percent, 75);
  assert.equal(stats([{ ...habit, goal: 5 }], ["2024-02-28"]).done, 0);
});
