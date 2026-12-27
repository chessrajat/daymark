"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TaskTimeline } from "@/components/tasks/task-timeline";
import { TaskWorkflow } from "../tasks/task-workflow";
import { type Task as WorkspaceTask, type Event } from "@/lib/types";

type Task = Pick<WorkspaceTask,"series_id"|"occurrence_outcome"> & { related:{id:string;title:string;status:string;blocks:boolean}[]|null; id:string;title:string;description:string;status:WorkspaceTask["status"];priority:string;target_date:string|null;dependency_reason:string|null };
export function MemberTaskDetail({id,tasks}:{id:string;tasks:Pick<WorkspaceTask,"id"|"title"|"status">[]}) {
  const [task,setTask] = useState<Task|null>(null);
  const [events,setEvents] = useState<Event[]>([]);
  const [nextCursor,setNextCursor] = useState<string|null>(null);
  const [loadingOlder,setLoadingOlder] = useState(false);
  const [olderError,setOlderError] = useState("");
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const load = useCallback(async () => {
    const r = await fetch(`/api/member/tasks/${encodeURIComponent(id)}`);
    const data = await r.json(); if (!r.ok) throw Error(data.error);
    setTask(data.task); setEvents(data.events); setNextCursor(data.nextCursor);
  },[id]);
  async function loadOlder() {
    if (!nextCursor || loadingOlder) return;
    setLoadingOlder(true); setOlderError("");
    try {
      const r = await fetch(`/api/member/tasks/${encodeURIComponent(id)}?before=${nextCursor}`);
      const data = await r.json(); if (!r.ok) throw Error(data.error);
      setEvents(current => [...data.events, ...current]); setNextCursor(data.nextCursor);
    } catch (e) { setOlderError((e as Error).message); }
    finally { setLoadingOlder(false); }
  }
  useEffect(()=>{ load().catch(e=>setError(e.message)).finally(()=>setLoading(false)); },[load]);
  async function submit(e:FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = await fetch(`/api/member/tasks/${encodeURIComponent(id)}`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({message}) });
      const data = await r.json(); if (!r.ok) throw Error(data.error);
      setMessage(""); await load();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <>
    {loading ? <p className="mt-8">Loading task…</p> : task ? <>
      <div className="drawer-body"><section><h1 className="text-3xl font-semibold">{task.title}</h1>
        <TaskWorkflow task={task} candidates={() => tasks} disabled={busy} save={async input => {
          setBusy(true);
          try {
            const response = await fetch("/api/member/tasks/" + id, {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "workflow", ...input }),
            });
            if (!response.ok) throw Error((await response.json()).error);
            await load();
          } finally { setBusy(false); }
        }}/>
        <p className="mt-3 whitespace-pre-wrap text-stone-700">{task.description}</p><div className="mt-5 flex flex-wrap gap-3 text-sm text-stone-600"><span>Priority: {task.priority}</span><span>Target: {task.target_date || "Not set"}</span></div></section>
      {task.related?.map(v=><Link key={v.id} scroll={false} className="related-row" href={"/my-tasks?task="+v.id}>
        <span>{v.blocks?"Blocks":"Depends on"} · {v.title}<small>{v.status}</small></span>
      </Link>)}
      <div className="mt-5">
      <TaskTimeline events={events} loading={false} hasOlder={!!nextCursor} loadingOlder={loadingOlder} olderError={olderError} loadOlder={loadOlder} />
      </div></div>
      <section className="drawer-actions pt-4"><h2 className="mb-4 text-xl font-semibold">Post an update</h2><form onSubmit={submit} className="form-stack"><label>Update<textarea className="min-h-28" required maxLength={10000} value={message} onChange={e=>setMessage(e.target.value)} placeholder="What changed?" /></label>{error && <p className="error" role="alert">{error}</p>}<Button disabled={busy}>{busy ? "Posting…" : "Post update"}</Button></form></section>
    </> : <p className="mt-8" role="alert">{error || "Task not found."}</p>}
  </>;
}
