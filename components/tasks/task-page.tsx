"use client";
import { TaskSheet } from "./task-sheet";
import { useWorkspace } from "@/lib/store";
import { localDay } from "@/lib/types";
import { TaskDetail } from "./task-detail";

export function TaskDrawer({id,showTask}:{id:string;showTask:(id:string|null)=>void}) {
  const s = useWorkspace(s=>s);
  const task = s.data.tasks.find(t=>t.id===id);
  return <TaskSheet customHeader={!!task} close={()=>showTask(null)}>
        {task ? <TaskDetail key={id} task={task} day={localDay()} showTask={showTask}/> :
          <div className="p-6">{s.loading?"Loading task…":s.error||"Task not found"}</div>}
  </TaskSheet>;
}
