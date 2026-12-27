import test from "node:test";
import assert from "node:assert/strict";
import { commandSchema } from "../lib/validation";
import { searchWorkspace } from "../lib/workspace-search";
import type { Data } from "../lib/types";

test("dependency commands require distinct task IDs and an explicit direction of change", () => {
  const id = crypto.randomUUID();
  const command = {action:"dependency", id, prerequisite:crypto.randomUUID(), linked:true};
  assert.ok(commandSchema.safeParse(command).success);
  assert.ok(commandSchema.safeParse({...command, linked:false}).success);
  assert.ok(!commandSchema.safeParse({...command, prerequisite:id}).success);
  assert.ok(!commandSchema.safeParse({...command, linked:undefined}).success);
});

test("search groups workspace matches and ranks task titles above contextual matches", () => {
  const task = {project_id:"p", module_id:"m", status:"To do" as const, priority:"Low",
    target_date:null, dependency_reason:null, member_id:null, team_id:null, assigned_at:null,
    created_at:"", updated_at:"", description:"", my_days:[]};
  const data:Data = {
    teams:[], members:[],
    projects:[{id:"p", name:"Atlas", description:"", created_at:""}],
    modules:[{id:"m", project_id:"p", name:"Billing", created_at:""}],
    tasks:[{...task,id:"a",title:"Invoices"}, {...task,id:"b",title:"Atlas rollout"}],
  };
  const [tasks,projects,modules] = searchWorkspace(data," ATLAS ");
  assert.deepEqual(tasks.rows.map(r=>r.id),["b","a"]);
  assert.equal(projects.rows[0].href,"/projects/p");
  assert.equal(modules.rows[0].href,"/projects/p/modules/m");
  assert.deepEqual(searchWorkspace(data,"billing invo")[0].rows.map(r=>r.id),["a"]);
  assert.ok(searchWorkspace(data,"missing").every(group=>!group.rows.length));
});
