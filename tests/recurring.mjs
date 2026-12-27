import assert from "node:assert/strict";
const base = process.env.TEST_BASE_URL || "http://localhost:3000";
const login = await fetch(base + "/api/auth/login", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: process.env.AUTH_USERNAME, password: process.env.AUTH_PASSWORD }),
});
assert.equal(login.status, 200);
const headers = { Cookie: login.headers.get("set-cookie").split(";")[0], "Content-Type":"application/json" };
async function command(body) {
  const response = await fetch(base + "/api/workspace", {method:"POST",headers,body:JSON.stringify(body)});
  const data = await response.json();
  assert.equal(response.status,200,data.error);
  return data.id;
}
async function load() {
  const response = await fetch(base + "/api/workspace", {headers});
  const data = await response.json();
  assert.equal(response.status,200,data.error);
  return data;
}
const date = offset => new Date(Date.now() + offset * 86400000).toISOString().slice(0,10);
const name = "Repeat test " + Date.now();
const project = await command({action:"project",name});
const repeat = { zone:"UTC", rule:{kind:"daily"} };
try {
  const first = await command({ action:"task",project_id:project,title:"Routine",repeat,day:date(-3) });
  const [snapshot,other] = await Promise.all([load(),load()]);
  const series = snapshot.series.find(r => r.project_id===project);
  assert.equal(series.next_day,date(1));
  const rows = data => data.tasks.filter(t => t.series_id===series.id);
  assert.equal(rows(snapshot).length,4);
  assert.equal(rows(other).length,4);
  assert.equal(rows(snapshot).filter(t => t.occurrence_outcome==="Missed").length,3);
  const current = rows(snapshot).find(t=>t.occurrence_day===date(0));
  assert.deepEqual(current.my_days,[date(0)]);
  await command({action:"edit",id:current.id,title:"Only today",description:"",priority:"Low"});
  assert.equal((await load()).series.find(s=>s.id===series.id).title,"Routine");
  await command({action:"edit",id:current.id,title:"New routine",description:"",priority:"High",future:true});
  await command({action:"workflow",id:current.id,from:"To do",step:"done"});
  const saved = await load();
  assert.equal(rows(saved).find(t=>t.id===first).title,"Routine");
  assert.equal(rows(saved).find(t=>t.id===current.id).status,"Completed");
  assert.equal(saved.series.find(s=>s.id===series.id).title,"New routine");
  for (const operation of ["pause","resume","stop"]) {
    await command({action:"series",operation,id:series.id});
    const r = (await load()).series.find(s=>s.id===series.id);
    assert.equal(r.paused,operation==="pause");
    assert.equal(r.stopped,operation==="stop");
  }
  const id = await command({action:"task",project_id:project,title:"Existing"});
  await command({action:"repeat",id,repeat});
  await command({action:"workflow",id,from:"To do",step:"skip"});
  const skipped = (await load()).tasks.find(t=>t.id===id);
  assert.equal(skipped.occurrence_outcome,"Skipped");
  await command({action:"delete_task",id});
  const after = await load();
  assert.equal(after.tasks.some(t=>t.id===id),false);
  assert.equal(after.series.find(s=>s.id===skipped.series_id).stopped,false);
  const weekly = {kind:"weekly",days:[1,3]};
  await command({action:"reschedule",id:skipped.series_id,rule:weekly});
  assert.deepEqual((await load()).series.find(s=>s.id===skipped.series_id).rule,weekly);
  const last = await command({action:"task",project_id:project,title:"Ending",repeat,day:date(-1)});
  const ending = await load();
  const parent = ending.tasks.find(t=>t.id===last).series_id;
  const today = ending.tasks.find(t=>t.series_id===parent && t.occurrence_day===date(0));
  await command({action:"delete_task",id:today.id,future:true});
  const final = await load();
  assert.equal(final.series.find(s=>s.id===parent).stopped,true);
  assert.deepEqual(final.tasks.filter(t=>t.series_id===parent).map(t=>t.id),[last]);
  console.log("PASS: catch-up, concurrent sync, independent history, edit scope, quick completion, pause/resume/stop, skip and deletion.");
} finally {
  await command({action:"delete_project",id:project,confirmation:name});
}
