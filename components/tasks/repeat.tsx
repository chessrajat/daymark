"use client";
import { useState } from "react";
import { ChevronRight, Pause, Play, Repeat2 } from "lucide-react";
import { useWorkspace } from "@/lib/store";
import { localDay, type Task } from "@/lib/types";
import { dayInZone, sameRule, nextOccurrence, repeatLabel, shiftDate, weekdays, type RepeatRule, type Series } from "@/lib/recurrence";
import { Button } from "../ui/button";
import { TaskSheet } from "./task-sheet";

export function schedule(rule: RepeatRule) {
  return { rule, zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
}

export function RepeatFields({ value, change, start, optional = false }: {
  value: RepeatRule | null;
  change: (rule: RepeatRule | null) => void;
  start: string;
  optional?: boolean;
}) {
  const date = new Date(start + "T00:00:00Z");
  return <div className="repeat-fields">
    <label><span><Repeat2 size={16}/> Repeat</span>
      <select value={value?.kind || ""} onChange={event => {
        const kind = event.target.value;
        if (kind === "daily" || kind === "weekdays") change({ kind });
        else if (kind === "weekly") change({ kind, days: [date.getUTCDay()] });
        else if (kind === "monthly") change({ kind, date: date.getUTCDate() });
        else if (kind === "custom") change({ kind, every: 2, unit: "days" });
        else change(null);
      }}>
        {optional && <option value="">Never</option>}
        <option value="daily">Daily</option>
        <option value="weekdays">Weekdays</option>
        <option value="weekly">Weekly</option>
        <option value="monthly">Monthly</option>
        <option value="custom">Custom</option>
      </select>
    </label>
    {value?.kind === "weekly" && <div className="repeat-week" role="group" aria-label="Repeat on">
      {[1,2,3,4,5,6,0].map(d => {
        const selected = value.days.includes(d);
        return <button type="button" key={d} aria-label={weekdays[d]} aria-pressed={selected}
          onClick={() => {
            if (selected && value.days.length === 1) return;
            change({ ...value, days: selected ? value.days.filter(n => n !== d) : [...value.days,d] });
          }}>{weekdays[d].slice(0,2)}</button>;
      })}
    </div>}
    {value?.kind === "monthly" && <label>Day of month
      <select value={value.date} onChange={e => change({ ...value, date: Number(e.target.value) })}>
        {Array.from({length:31}, (_,i) => <option key={i}>{i+1}</option>)}
      </select>
      {value.date > 28 && <small>Shorter months use their last day.</small>}
    </label>}
    {value?.kind === "custom" && <div className="repeat-interval">
      <label>Every
        <input type="number" required min={1} max={365} inputMode="numeric" value={value.every || ""}
          onChange={e => change({ ...value, every: Number(e.target.value) })}/>
      </label>
      <label>Unit
        <select value={value.unit} onChange={e => change({...value,unit:e.target.value === "weeks" ? "weeks" : "days"})}>
          <option value="days">Days</option><option value="weeks">Weeks</option>
        </select>
      </label>
    </div>}
    {optional && value && validRule(value) && <small>Starts {nextOccurrence(value,start,start)} in My Day. Each date gets a fresh task.</small>}
  </div>;
}

function validRule(rule: RepeatRule) {
  return rule.kind !== "custom" || (Number.isInteger(rule.every) && rule.every >= 1 && rule.every <= 365);
}

export function RepeatEditor({ task, series, close, showTask }: {
  task?: Task;
  series?: Series;
  close: () => void;
  showTask: (id: string) => void;
}) {
  const { command, data } = useWorkspace(s => s);
  const [rule,setRule] = useState<RepeatRule>(series?.rule ?? { kind: "daily" });
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [stopping,setStopping] = useState(false);
  const today = series ? dayInZone(series.zone) : localDay();
  const history = series ? data.tasks.filter(t => t.series_id === series.id)
    .sort((a,b) => b.occurrence_day!.localeCompare(a.occurrence_day!)) : [];
  async function save(body: unknown) {
    setError("");
    setBusy(true);
    try {
      await command(body);
      close();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const content = (
    <div className={task ? "repeat-editor" : "drawer-body repeat-editor"}>
      {!task && <h3 className="editing-title">{series?.title}</h3>}
      {error && <p role="alert" className="error">{error}</p>}
      {series?.stopped ? <p>This schedule has ended.</p> : <>
        <RepeatFields start={today} value={rule} change={r => r && setRule(r)} />
        <p>{series?.paused ? "Paused" : validRule(rule) && (
          <>Next occurrence on {series && sameRule(rule,series.rule)
            ? series.next_day : nextOccurrence(rule,today,shiftDate(today,1))}</>
        )} · {series?.zone || schedule(rule).zone}</p>
        {!series && <p>This task counts for today, even if you already finished it.</p>}
        <Button disabled={busy || !validRule(rule) || (!!series && sameRule(rule,series.rule))} onClick={() => save(series
          ? { action:"reschedule", id:series.id, rule }
          : { action:"repeat", id:task!.id, repeat:schedule(rule) })}>
          {series ? "Save schedule" : "Start repeating"}
        </Button>
        {series && <>
          <Button variant="outline" disabled={busy} onClick={() => save({ action:"series", id:series.id, operation:series.paused ? "resume" : "pause" })}>
            {series.paused ? <Play size={16}/> : <Pause size={16}/>}
            {series.paused ? "Resume schedule" : "Pause schedule"}
          </Button>
          {stopping && <p>Existing tasks and their history will stay. No new occurrences will be added.</p>}
          <Button variant="ghost" className="text-red-700" disabled={busy} onClick={() =>
            stopping ? save({action:"series",id:series.id,operation:"stop"}) : setStopping(true)}>
            {stopping ? "Confirm stop" : "Stop repeating"}
          </Button>
        </>}
      </>}
      {!!history.length && <section className="task-relations">
        <h3>Occurrence history</h3>
        {history.map(t => <button key={t.id} className="related-row" onClick={() => {close(); showTask(t.id);}}>
          <span>{t.occurrence_day}</span>{t.occurrence_outcome || t.status}<ChevronRight size={16}/>
        </button>)}
      </section>}
    </div>
  );
  return task ? content : <TaskSheet title="Repeat task" close={close}>{content}</TaskSheet>;
}

export function ScheduleList({ close, showTask }: {close:()=>void; showTask:(id:string)=>void}) {
  const {series = [], projects} = useWorkspace(s => s.data);
  const [selected,setSelected] = useState("");
  const current = series.find(r => r.id === selected);
  return <TaskSheet title="Recurring tasks" close={close}>
    <div className="drawer-body">
      {!series.length && <p>Choose Repeat when creating a task or open an existing task to set its schedule.</p>}
      {series.map(r => <button className="related-row" key={r.id} onClick={() => setSelected(r.id)}>
        <Repeat2 size={18}/><span>{r.title}
          <small>{projects.find(p => p.id === r.project_id)?.name} · {repeatLabel(r.rule)}</small>
          <small>{r.stopped ? "Stopped" : r.paused ? "Paused" : "Next " + r.next_day}</small>
        </span><ChevronRight size={18}/>
      </button>)}
    </div>
    {current && <RepeatEditor series={current} close={() => setSelected("")} showTask={id => { close(); showTask(id); }}/>}
  </TaskSheet>;
}
