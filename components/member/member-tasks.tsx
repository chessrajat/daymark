"use client";
import { onDayRefresh } from "@/lib/day-refresh";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { TaskSheet } from "../tasks/task-sheet";
import { MemberTaskDetail } from "./member-task-detail";
import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";
import { FilterPanel } from "@/components/ui/filter-panel";
import { statuses, type Task as WorkspaceTask } from "@/lib/types";

type Task = Pick<WorkspaceTask,"series_id" | "occurrence_outcome"> & { id:string;title:string;description:string;status:WorkspaceTask["status"];priority:string;target_date:string|null;created_at:string;updated_at:string };
export function MemberTasks({ name }: { name:string }) {
  const id = useSearchParams().get("task");
  const router = useRouter();
  const [tasks,setTasks] = useState<Task[]>([]);
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(true);
  const [status,setStatus] = useState("open");
  const [dateField,setDateField] = useState("target_date");
  const [from,setFrom] = useState("");
  const [to,setTo] = useState("");
  useEffect(() => {
    let request: AbortController | undefined;
    const unsubscribe = onDayRefresh(async () => {
      request?.abort();
      const { signal } = request = new AbortController();
      try {
        const r = await fetch("/api/member/tasks", { signal });
        const data = await r.json();
        if (!r.ok) throw Error(data.error);
        if (!signal.aborted) { setTasks(data.tasks); setError(""); }
      } catch (e) {
        if (!signal.aborted) setError((e as Error).message);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    });
    return () => { unsubscribe(); request?.abort(); };
  }, [id]);
  const shown = tasks.filter((t) => {
    if (status === "open" && ["Completed","Dropped"].includes(t.status)) return false;
    if (status !== "all" && status !== "open" && t.status !== status) return false;
    const value = dateField === "target_date" ? t.target_date : dateField === "created_at" ? t.created_at.slice(0,10) : t.updated_at.slice(0,10);
    if ((from || to) && !value) return false;
    return (!from || value! >= from) && (!to || value! <= to);
  });
  return <main className="member-home mx-auto min-h-screen max-w-5xl px-5 py-8">
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-3xl font-semibold">My tasks</h1><p className="text-stone-500">{name}</p></div><LogoutButton /></header>
    <div className="member-controls">
      <label><span className="sr-only">Status</span><select className="mt-1 w-full rounded-lg border p-2" value={status} onChange={e=>setStatus(e.target.value)}><option value="open">Open tasks</option><option value="all">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
      <FilterPanel title="Dates" count={Number(!!from) + Number(!!to)} reset={() => {setDateField("target_date");setFrom("");setTo("");}}>
      <div className="task-filters">
      <label className="text-sm">Date type<select className="mt-1 w-full rounded-lg border p-2" value={dateField} onChange={e=>setDateField(e.target.value)}><option value="target_date">Target date</option><option value="created_at">Created</option><option value="updated_at">Updated</option></select></label>
      <label className="text-sm">From<input className="mt-1 w-full rounded-lg border p-2" type="date" max={to || undefined} value={from} onChange={e=>setFrom(e.target.value)} /></label>
      <label className="text-sm">To<input className="mt-1 w-full rounded-lg border p-2" type="date" min={from || undefined} value={to} onChange={e=>setTo(e.target.value)} /></label>
      </div>
      </FilterPanel>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    {loading ? <p>Loading tasks…</p> : shown.length ? <div className="space-y-3">{shown.map(t=><Link scroll={false} href={`/my-tasks?task=${t.id}`} key={t.id} className="block rounded-2xl border border-stone-200 bg-white p-5 shadow-sm hover:border-emerald-600"><div className="flex justify-between gap-3"><strong>{t.title}</strong><span className="text-sm text-stone-600">{t.occurrence_outcome || t.status}</span></div><p className="mt-1 line-clamp-2 text-sm text-stone-500">{t.description}</p><p className="mt-2 text-xs text-stone-500">{t.series_id && "Recurring · "}{t.target_date ? `Target: ${t.target_date}` : "No target date"}</p></Link>)}</div> : <p className="rounded-2xl border border-stone-200 bg-white p-6 text-stone-500">No tasks match these filters.</p>}
    {id && <TaskSheet close={()=>router.replace("/my-tasks",{scroll:false})}>
      <MemberTaskDetail tasks={tasks} key={id} id={id}/>
    </TaskSheet>}
  </main>;
}
