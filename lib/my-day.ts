import type { Task } from "./types";

export function myDayState(task: Pick<Task, "my_days" | "my_day_removals" | "status">, day: string) {
  if (task.my_days.includes(day)) return "planned";
  if (!day || task.status === "Completed" || task.status === "Dropped") return null;

  const lastRemoval = (task.my_day_removals ?? []).reduce(
    (latest, date) => date <= day && date > latest ? date : latest,
    "",
  );
  return task.my_days.some((date) => date < day && date > lastRemoval)
    ? "carried"
    : null;
}
