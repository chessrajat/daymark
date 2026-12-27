import { localDay } from "./types";

export function onDayRefresh(refresh: (day: string) => void) {
  let lastDay = "";
  function sync() {
    lastDay = localDay();
    refresh(lastDay);
  }
  sync();
  const timer = window.setInterval(() => { if (localDay() !== lastDay) sync(); }, 30_000);
  function visible() { if (!document.hidden) sync(); }
  window.addEventListener("online", sync);
  document.addEventListener("visibilitychange", visible);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("online", sync);
    document.removeEventListener("visibilitychange", visible);
  };
}
