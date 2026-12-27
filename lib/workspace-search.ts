import type { Data } from "./types";

export function searchWorkspace(data: Data, query: string) {
  const projects = new Map(data.projects.map(p => [p.id, p.name]));
  const modules = new Map(data.modules.map(m => [m.id, m.name]));
  const terms = query.trim().toLowerCase().split(/\s+/);
  function rank(title: string, extra = "") {
    const name = title.toLowerCase();
    const text = name + " " + extra.toLowerCase();
    if (!terms.every(term => text.includes(term))) return 0;
    return name.startsWith(terms[0]) ? 3 : terms.every(term => name.includes(term)) ? 2 : 1;
  }
  const tasks = data.tasks.map(t => {
    const context = [projects.get(t.project_id), modules.get(t.module_id || ""), t.status].filter(Boolean).join(" · ");
    return { id:t.id, title:t.title, context, href:"", score:rank(t.title, context+" "+t.description) };
  });
  const groups = {
    Tasks: tasks,
    Projects: data.projects.map(p => ({ id:p.id, title:p.name, context:"", href:"/projects/"+p.id, score:rank(p.name,p.description) })),
    Modules: data.modules.map(m => {
      const context = projects.get(m.project_id) || "";
      return { id:m.id, title:m.name, context, href:"/projects/"+m.project_id+"/modules/"+m.id, score:rank(m.name,context) };
    }),
  };
  return Object.entries(groups).map(([label, rows]) => ({
    label, rows: rows.filter(r => r.score).sort((a,b) => b.score-a.score),
  }));
}
