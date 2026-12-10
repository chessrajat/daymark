"use client";

import { useEffect, useState } from "react";
import type { ActiveQuote } from "@/lib/quotes";

export function OverviewQuote() {
  const [quote, setQuote] = useState<ActiveQuote | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;
    async function refresh() {
      try {
        const response = await fetch("/api/quotes/current", { signal: controller.signal });
        if (!response.ok) throw Error("Could not load quote");
        const active: ActiveQuote | null = await response.json();
        if (controller.signal.aborted) return;
        setQuote(active);
        if (active) timer = window.setTimeout(refresh, Math.max(500, active.remaining_ms + 250));
      } catch {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 60_000);
      }
    }
    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);

  return quote ? (
    <img className="overview-quote" src={`/api/quotes/${quote.id}`} alt={quote.name} width={320} height={320} />
  ) : null;
}
