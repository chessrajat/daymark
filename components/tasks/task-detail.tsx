"use client";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/store";
import { assignedDays, type Event, type Task } from "@/lib/types";
import { myDayState } from "@/lib/my-day";
import { isOverdue } from "@/lib/target-date";
import { Folder, Repeat2, Sun, Link2, X, Ellipsis, Trash2, Pencil, CalendarDays, Flag, ChevronDown, Plus, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { RepeatEditor } from "./repeat";
import { dayInZone, repeatLabel } from "@/lib/recurrence";
import { WorkspaceWorkflow } from "./task-workflow";
import { TaskHeader, TaskSheet } from "./task-sheet";
import { TaskTimeline } from "./task-timeline";
import { TaskUpdateForm } from "./task-update-form";
import { searchWorkspace } from "@/lib/workspace-search";
const stamp = (s: string) =>
  new Date(s).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function TaskDetail({ task: t, day, showTask }: { showTask:(id:string|null)=>void; task: Task; day: string }) {
  const s = useWorkspace((s) => s);
  const [events, setEvents] = useState<Event[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState("");
  const historyBusy = useRef(false);
  const historyVersion = useRef(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [team, setTeam] = useState(t.team_id || "");
  const [member, setMember] = useState(t.member_id || "");

  const series = s.data.series?.find(r => r.id === t.series_id);
  const canChangeFuture = series && !series.stopped && t.occurrence_day && t.occurrence_day >= dayInZone(series.zone);
  const [loading, setLoading] = useState(true);
  type Panel = "Update" | "Repeat" | "Delete" | "Assignment" | "Due date" | "Description" | "Dependencies";
  const [panel, setPanel] = useState<Panel>("Update");
  const editor = useRef<HTMLElement>(null);
  const activity = useRef<HTMLDivElement>(null);
  useEffect(() => {
    editor.current?.scrollIntoView({block:"start"});
    if (panel === "Delete") editor.current?.querySelector("button")?.focus();
  }, [panel]);
  const [query,setQuery] = useState("");
  const [reverse,setReverse] = useState(false);
  const upstream = s.data.tasks.filter(v=>t.depends_on?.includes(v.id));
  const downstream = s.data.tasks.filter(v=>v.depends_on?.includes(t.id));
  const candidates = panel==="Dependencies" ? searchWorkspace(s.data,query)[0].rows
    .filter(r=>r.id!==t.id && ![...upstream,...downstream].some(v=>v.id===r.id)) : [];
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);
  function openPanel(name: Panel) {
    if (name === "Assignment") {
      setTeam(t.team_id || "");
      setMember(t.member_id || "");
    }
    if (name === "Dependencies") {
      setQuery("");
      setReverse(false);
    }
    setError("");
    setPanel(name === panel ? "Update" : name);
  }
  async function removeTask(future = false) {
    setBusy(true);
    try {
      await s.command({ action: "delete_task", id: t.id, future });
      showTask(null);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  async function refresh() {
    const version = ++historyVersion.current;
    const r = await fetch(`/api/tasks/${t.id}?page=1`);
    if (!r.ok) throw Error("Could not load the timeline.");
    const page = await r.json();
    if (version !== historyVersion.current) return;
    setEvents(page.events);
    setNextCursor(page.nextCursor);
    setOlderError("");
    setLoading(false);
  }
  async function loadOlder() {
    if (!nextCursor || historyBusy.current) return;
    historyBusy.current = true;
    setLoadingOlder(true);
    setOlderError("");
    const version = historyVersion.current;
    try {
      const r = await fetch(`/api/tasks/${t.id}?page=1&before=${nextCursor}`);
      if (!r.ok) throw Error("Could not load older activity. Try again.");
      const page = await r.json();
      if (version !== historyVersion.current) return;
      setEvents((current) => [...page.events, ...current]);
      setNextCursor(page.nextCursor);
    } catch (error) {
      if (version === historyVersion.current) setOlderError((error as Error).message);
    } finally {
      historyBusy.current = false;
      setLoadingOlder(false);
    }
  }
  useEffect(() => {
    refresh().catch((e) => {
      setError(e.message);
      setLoading(false);
    });
  }, [t.id]);
  async function run(body: {action:string; [key:string]:unknown}) {
    setBusy(true);
    setError("");
    try {
      await s.command(body);
      await refresh();
      if (panel !== "Dependencies" && body.action !== "day") setPanel("Update");
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  function link(id:string, prerequisite:string, linked:boolean) {
    return run({action:"dependency",id,prerequisite,linked});
  }
  function relations(label:string, tasks:Task[], inverse:boolean, editing=false) {
    if(!tasks.length) return null;
    return <section className="task-relations">
      <h3>{label}</h3>
      {tasks.map(v=><div key={v.id} className="flex items-center">
        <button className="related-row" disabled={busy} onClick={()=>showTask(v.id)}>
          <Link2 size={15}/><span>{v.title}<small>{s.data.projects.find(p=>p.id===v.project_id)?.name} · {v.status}</small></span>
        </button>
        {editing && <Button size="icon" variant="ghost" aria-label={"Unlink "+v.title} disabled={busy}
          onClick={()=>link(inverse?v.id:t.id,inverse?t.id:v.id,false)}><X size={16}/></Button>}
      </div>)}
    </section>;
  }
  return <>
    <TaskHeader>
      {!t.series_id &&
      <button className="day-toggle" disabled={busy} aria-pressed={!!myDayState(t,day)}
        aria-label={myDayState(t,day) ? "Remove from My Day" : "Add to My Day"}
        onClick={() => run({ action: "day", id: t.id, day, included: !myDayState(t,day) })}>
        <Sun size={18}/> My Day
      </button>}
      <details className="task-more" ref={menu}
        onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}
        onKeyDown={e => {
          if (e.key === "Escape" && e.currentTarget.open) {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.open = false;
            e.currentTarget.querySelector("summary")?.focus();
          }
        }}>
        <summary aria-label="More task actions"><Ellipsis size={22}/></summary>
        <div onClick={() => { if (menu.current) menu.current.open = false; }}>
          <button disabled={busy} onClick={() => openPanel("Description")}><Pencil size={16}/>Edit details</button>
          <button disabled={busy} onClick={() => openPanel("Dependencies")}><Link2 size={16}/>Dependencies</button>
          {t.status !== "Completed" && t.status !== "Dropped" &&
            <button disabled={busy} onClick={() => run({ action: "workflow", id: t.id, step: "drop", from: t.status })}>
              <X size={16}/>Drop task
            </button>}
          <button disabled={busy} className="delete-task" onClick={() => t.series_id ? openPanel("Delete") : removeTask()}>
            <Trash2 size={16}/><span>Delete task<small>{t.series_id ? "Choose occurrences" : "Deletes immediately"}</small></span>
          </button>
        </div>
      </details>
    </TaskHeader>
    <div className="drawer-body">
      <div className="detail-project"><Folder size={14}/>
        {s.data.projects.find(p=>p.id===t.project_id)?.name}
        {t.occurrence_day && " · " + t.occurrence_day}
      </div>
      <h2 className="my-3 text-xl font-semibold tracking-tight">{t.title}</h2>
      <WorkspaceWorkflow task={t} busy={busy} setBusy={setBusy} refresh={refresh} />
      <div className="task-properties">
        <label><Flag size={16}/>Priority
          <select aria-label="Priority" value={t.priority} disabled={busy}
            onChange={e => run({action:"set_priority",id:t.id,priority:e.target.value})}>
            {["Low","Medium","High"].map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <button disabled={busy} aria-expanded={panel==="Assignment"} onClick={() => openPanel("Assignment")}>
          <UserRound size={16}/>Assignee
          <strong>{s.data.members.find(m=>m.id===t.member_id)?.name || s.data.teams.find(v=>v.id===t.team_id)?.name || "Unassigned"}</strong><ChevronDown size={16}/>
        </button>
        <button disabled={busy} aria-expanded={panel==="Due date"} onClick={() => openPanel("Due date")}>
          <CalendarDays size={16}/>Due date<strong className={isOverdue(t.target_date,t.status,day) ? "text-red-700" : ""}>{t.target_date || "Set date"}</strong><ChevronDown size={16}/>
        </button>
        <label><Folder size={16}/>Module
          <select
            aria-label="Task module"
            value={t.module_id || ""}
            disabled={busy}
            onChange={(e) =>
              run({
                action: "move_module",
                id: t.id,
                module_id: e.target.value || null,
              })
            }
          >
            <option value="">No module</option>
            {s.data.modules
              .filter((m) => m.project_id === t.project_id)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>

        </label>
        <button disabled={busy} aria-expanded={panel==="Repeat"} onClick={() => openPanel("Repeat")}>
          <Repeat2 size={16}/>Repeat<strong>{series ? series.stopped ? "Stopped" : series.paused ? "Paused" : repeatLabel(series.rule) : "Never"}</strong><ChevronDown size={16}/>
        </button>
      </div>
      {panel !== "Update" && panel !== "Dependencies" && <section className="property-editor" ref={editor}>
        <header><h3>{panel==="Description" ? "Edit details" : panel==="Delete" ? "Delete recurring task" : panel}</h3>
          <button disabled={busy} aria-label="Cancel edit" onClick={() => openPanel("Update")}><X size={18}/></button>
        </header>
        {error && <p role="alert" className="error">{error}</p>}
        {panel==="Due date" && <form className="property-form" onSubmit={e=>{
          e.preventDefault();
          const value = new FormData(e.currentTarget).get("date");
          run({action:"set_target_date",id:t.id,target_date:value || null});
        }}>
          <input type="date" name="date" aria-label="Due date" defaultValue={t.target_date || ""} min={day} max="9999-12-31"/>
          <div className="property-pair">
            {t.target_date && <Button type="button" variant="outline" disabled={busy} onClick={()=>run({action:"set_target_date",id:t.id,target_date:null})}>Clear date</Button>}
            <Button disabled={busy}>Save date</Button>
          </div>
        </form>}
        {panel==="Repeat" && <RepeatEditor task={t} series={series} showTask={showTask} close={() => {setPanel("Update"); void refresh().catch(e=>setError(e.message));}}/>}
        {panel==="Delete" && <>
        <p>Deleting an occurrence removes its updates and attachments permanently.</p>

        <Button variant="outline" disabled={busy} onClick={() => removeTask()}>Delete this occurrence</Button>
        {canChangeFuture && <Button className="bg-red-700" disabled={busy} onClick={() => removeTask(true)}>Delete this and future occurrences</Button>}
        </>}
      {panel==="Description" && (
          <form
            className="property-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              await run({ action: "edit", id: t.id, ...fields, future:fields.future === "yes" });
            }}
          >
            <label>
              Title
              <input
                autoFocus name="title"
                defaultValue={t.title}
                required
                maxLength={200}
              />
            </label>
            <label>
              Description
              <textarea
                name="description"
                defaultValue={t.description}
                maxLength={10000}
              />
            </label>
            {canChangeFuture ? <>
              <label>Priority<select name="priority" defaultValue={t.priority}>
                {["Low","Medium","High"].map(p => <option key={p}>{p}</option>)}
              </select></label>
              <label>Apply title, description and priority to
                <select name="future"><option value="no">Only this occurrence</option><option value="yes">This and future occurrences</option></select>
              </label>
            </> : <input type="hidden" name="priority" value={t.priority}/>}
            <Button disabled={busy}>Save details</Button>
          </form>
      )}
      {panel==="Assignment" && (
        <form
          className="property-form"
          onSubmit={(e) => {
            e.preventDefault();
            run({
              action: "assign",
              id: t.id,
              team_id: team || null,
              member_id: member || null,
            });
          }}
        >
          <div>
            <small>
              {t.assigned_at
                ? `${assignedDays(t.assigned_at)} days · since ${stamp(t.assigned_at)}`
                : "Not assigned yet"}
            </small>
          </div>
          <div className="property-pair">
            <label>
              Team
              <select
                value={team}
                onChange={(e) => {
                  setTeam(e.target.value);
                  setMember("");
                }}
              >
                <option value="">No team</option>
                {s.data.teams.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Member
              <select
                value={member}
                onChange={(e) => setMember(e.target.value)}
              >
                <option value="">Unassigned</option>
                {s.data.members
                  .filter((m) => !team || m.team_id === team)
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <Button  disabled={busy}>
            Save assignment
          </Button>
        </form>
      )}
      </section>}
      <p className="my-3 text-xs text-stone-500">Created {stamp(t.created_at)}</p>
      {t.description && <p className="my-4 whitespace-pre-wrap text-sm">{t.description}</p>}
      <button className="manage-links" disabled={busy} onClick={() => openPanel("Dependencies")}>
        <Link2 size={16}/> {upstream.length + downstream.length ? "Manage dependencies" : "Add dependency"} <Plus size={16}/>
      </button>
      {relations("Depends on",upstream,false)}
      {relations("Blocks",downstream,true)}
      <div className="mt-5" ref={activity}>
        <TaskTimeline events={events} loading={loading} hasOlder={!!nextCursor}
          loadingOlder={loadingOlder} olderError={olderError} loadOlder={loadOlder} />
      </div>
    </div>
    <section className="drawer-actions" aria-label="Post an update">
      {panel === "Update" && error && <p role="alert" className="error">{error}</p>}
      <TaskUpdateForm taskId={t.id} targetDate={t.target_date}
        busy={busy} setBusy={setBusy}
        setError={setError} refresh={refresh} refreshWorkspace={s.refresh}
        onSaved={() => activity.current?.scrollIntoView({ block: "end" })}
      />
    </section>
    {panel === "Dependencies" && <TaskSheet title="Dependencies" close={() => { if (!busy) openPanel("Update"); }}>
      <div className="drawer-body link-editor">
        <h3 className="editing-title">{t.title}</h3>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="link-search">
          <div className="link-direction" role="group" aria-label="Relationship">
            <button aria-pressed={!reverse} onClick={()=>setReverse(false)}>Depends on</button>
            <button aria-pressed={reverse} onClick={()=>setReverse(true)}>Blocks</button>
          </div>
          <input className="min-w-0 flex-1" type="search" placeholder="Find a task to link" aria-label="Find a task to link" value={query} onChange={e=>setQuery(e.target.value)}/>
        </div>
        <div className="link-results">
          {!candidates.length && <p className="p-2 text-sm">No matching tasks</p>}
          {candidates.map(r=><button className="related-row" key={r.id} disabled={busy}
            onClick={()=>link(reverse?r.id:t.id,reverse?t.id:r.id,true)}>
            <span>{r.title}<small>{r.context}</small></span><Plus size={16}/> Link
          </button>)}
        </div>
        {relations("Depends on",upstream,false,true)}
        {relations("Blocks",downstream,true,true)}
      </div>
    </TaskSheet>}
  </>;
}
