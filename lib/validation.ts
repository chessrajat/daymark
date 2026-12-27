import { steps } from "./task-workflow";
import { z } from "zod";
import { priorities, statuses } from "./types";
const name = z.string().trim().min(1).max(200);
const uuid = z.uuid();
export const targetDateSchema = z.iso.date().nullable();
export const workflowSchema = z.object({
  action: z.literal("workflow"),
  id: z.uuid(),
  from: z.enum(statuses),
  step: z.enum(Object.keys(steps) as (keyof typeof steps)[]),
  reason: z.string().trim().max(2000).optional(),
  prerequisite: z.uuid().optional(),
}).refine(v => v.step !== "block" || !!v.reason, "Describe what is blocking you.")
  .refine(v => v.step !== "wait" || (!!v.prerequisite && v.prerequisite !== v.id),
    "Choose another task to wait on.");

const repeatRule = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("daily") }),
  z.object({ kind: z.literal("weekdays") }),
  z.object({ kind: z.literal("weekly"), days: z.array(z.int().min(0).max(6)).min(1).max(7) }),
  z.object({ kind: z.literal("monthly"), date: z.int().min(1).max(31) }),
  z.object({ kind: z.literal("custom"), every: z.int().min(1).max(365), unit: z.enum(["days","weeks"]) }),
]);
const repeat = z.object({
  rule: repeatRule,
  zone: z.string().max(80).refine(zone => {
    try { new Intl.DateTimeFormat("en", {timeZone:zone}); return /^[a-zA-Z_]/.test(zone); }
    catch { return false; }
  }, "Choose a valid time zone."),
});

export const commandSchema = z.discriminatedUnion("action", [
  workflowSchema,
  z.object({ action: z.literal("repeat"), id: uuid, repeat }),
  z.object({ action: z.literal("series"), id: uuid, operation: z.enum(["pause","resume","stop"]) }),
  z.object({ action: z.literal("reschedule"), id: uuid, rule: repeatRule }),
  z.object({ action: z.literal("dependency"), id: uuid, prerequisite: uuid, linked: z.boolean() })
    .refine(d => d.id !== d.prerequisite, "A task cannot depend on itself."),
  z.object({ action: z.literal("place_project"), id: uuid, target_id: uuid, placement: z.enum(["before", "after"]) }),
  z.object({ action: z.literal("place_module"), id: uuid, target_id: uuid, placement: z.enum(["before", "after"]) }),
  z.object({ action: z.literal("place_my_day_task"), day: z.iso.date(), id: uuid, target_id: uuid, placement: z.enum(["before", "after"]) }),
  z.object({ action: z.literal("move_project"), id: uuid, direction: z.enum(["up", "down"]) }),
  z.object({ action: z.literal("reorder_module"), id: uuid, direction: z.enum(["up", "down"]) }),
  z.object({
    action: z.literal("project"),
    name,
    description: z.string().max(10000).default(""),
  }),
  z.object({ action: z.literal("module"), project_id: uuid, name }),
  z.object({ action: z.literal("rename_module"), id: uuid, name }),
  z.object({ action: z.literal("delete_module"), id: uuid }),
  z.object({ action: z.literal("delete_task"), id: uuid, future: z.boolean().optional() }),
  z.object({ action: z.literal("set_priority"), id: uuid, priority: z.enum(priorities) }),
  z.object({ action: z.literal("set_target_date"), id: uuid, target_date: targetDateSchema }),
  z.object({
    action: z.literal("move_module"),
    id: uuid,
    module_id: uuid.nullable(),
  }),
  z.object({
    action: z.literal("delete_project"),
    id: uuid,
    confirmation: name,
  }),
  z.object({ action: z.literal("team"), name }),
  z.object({ action: z.literal("remove_member"), id: uuid, team_id: uuid }),
  z.object({ action: z.literal("delete_team"), id: uuid }),
  z.object({ action: z.literal("delete_member"), id: uuid }),
  z.object({ action: z.literal("member"), name, team_id: uuid.nullable() }),
  z.object({
    action: z.literal("task"),
    repeat: repeat.optional(),
    member_id: uuid.nullable().default(null),
    day: z.iso.date().optional(),
    project_id: uuid,
    module_id: uuid.nullable().default(null),
    title: name,
    description: z.string().max(10000).default(""),
    priority: z.enum(priorities).default("Medium"),
    target_date: targetDateSchema.default(null),
  }),
  z.object({
    action: z.literal("edit"),
    future: z.boolean().optional(),
    id: uuid,
    title: name,
    description: z.string().max(10000),
    priority: z.enum(priorities),
    target_date: targetDateSchema.optional(),
  }),
  z.object({ action: z.literal("status"), id: uuid, status: z.enum(statuses), dependency_reason: z.string().trim().max(2000).optional() }),
  z.object({
    action: z.literal("assign"),
    id: uuid,
    member_id: uuid.nullable(),
    team_id: uuid.nullable(),
  }),
  z.object({
    action: z.literal("update"),
    status: z.enum(statuses).optional(),
    dependency_reason: z.string().trim().max(2000).optional(),
    id: uuid,
    message: z.string().trim().min(1).max(10000),
    target_date: targetDateSchema.optional(),
  }),
  z.object({
    action: z.literal("day"),
    id: uuid,
    day: z.iso.date(),
    included: z.boolean(),
  }),
]);
