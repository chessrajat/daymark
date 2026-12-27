"use client";
import * as D from "@radix-ui/react-dialog";
import { Search, X, ChevronRight, Folder, Layers, ListChecks } from "lucide-react";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { searchWorkspace } from "@/lib/workspace-search";
import { useWorkspace } from "@/lib/store";
import { trackDialogViewport } from "../ui/dialog";
import { TaskDrawer } from "../tasks/task-page";

export function WorkspaceSearch() {
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState("");
  const [scope, setScope] = useState("All");
  const [expanded,setExpanded] = useState("");
  const {data,loading,error} = useWorkspace(s=>s);
  const params = useSearchParams();
  const path = usePathname();
  const router = useRouter();
  const id = params.get("task");
  function showTask(next: string | null) {
    const url = new URLSearchParams(params);
    if (next) url.set("task", next);
    else url.delete("task");
    const href = path + (url.size ? "?" + url : "");
    if (next) router.push(href,{scroll:false});
    else router.replace(href,{scroll:false});
  }
  const groups = open ? searchWorkspace(data,query).filter(g => scope === "All" || g.label === scope) : [];
  const icons = { Tasks: ListChecks, Projects: Folder, Modules: Layers };
  function changeOpen(value: boolean) {
    setOpen(value);
    setScope("All");
    setQuery("");
    setExpanded("");
  }
  return <>
    <D.Root open={open} onOpenChange={changeOpen}>
      <D.Trigger asChild>
        <Button className="workspace-search" variant="ghost" size="icon" aria-label="Search workspace"><Search size={18}/><span>Search</span></Button>
      </D.Trigger>
      <D.Portal>
        <D.Overlay className="workspace-shade"/>
        <D.Content ref={trackDialogViewport} className="workspace-picker" aria-describedby={undefined} onKeyDown={e=>{
          if (!["ArrowDown","ArrowUp","Enter"].includes(e.key)) return;
          const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("input,[data-result]"));
          const index = items.indexOf(e.target as HTMLElement);
          if(index<0) return;
          if(e.key==="Enter"){ if(!index) items[1]?.click(); return; }
          e.preventDefault();
          items[(index+items.length+(e.key==="ArrowDown"?1:-1))%items.length].focus();
        }}>
          <D.Title className="sr-only">Search workspace</D.Title>
          <div className="picker-search">
            <Search size={20}/>
            <input type="search" enterKeyHint="search" aria-label="Search workspace" placeholder="Search your workspace" value={query} onChange={e=>setQuery(e.target.value)}/>
            <D.Close aria-label="Close search"><X size={18}/></D.Close>
          </div>
          <div className="picker-scopes" role="group" aria-label="Search in">
            {["All", ...Object.keys(icons)].map(label =>
              <button key={label} aria-pressed={scope === label} onClick={() => {
                setScope(label);
                setExpanded("");
              }}>{label}</button>
            )}
          </div>
          <div className="picker-results">
            {loading || error || !groups.some(g=>g.rows.length) ? <p className="p-4">{error || (loading?"Loading…":"No results found")}</p> :
              groups.map(({label,rows})=> {
                const Icon = icons[label as keyof typeof icons];
                return rows.length>0 && <section key={label}>
                <h3>{label} · {rows.length}</h3>
                {rows.slice(0,expanded===label ? rows.length : 8).map(r=><button key={r.id} data-result className="related-row" onClick={()=>{
                  changeOpen(false);
                  if(r.href) router.push(r.href);
                  else showTask(r.id);
                }}><Icon size={18}/><span>{r.title}<small>{r.context}</small></span><ChevronRight size={16}/></button>)}
                {rows.length>8 && <button data-result className="p-2 text-xs font-medium text-emerald-800"
                  onClick={()=>setExpanded(expanded===label?"":label)}>
                  {expanded===label?"Show fewer":"Show all "+rows.length+" "+label.toLowerCase()}
                </button>}
              </section>})}
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
    {id && <TaskDrawer id={id} showTask={showTask}/>}
  </>;
}
