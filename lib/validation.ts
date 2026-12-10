import { z } from "zod";
import { priorities, statuses } from "./types";
const name = z.string().trim().min(1).max(200);
const uuid = z.uuid();
export const targetDateSchema = z.iso.date().nullable();
export const commandSchema = z.discriminatedUnion("action", [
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
  z.object({ action: z.literal("delete_task"), id: uuid }),
  z.object({ action: z.literal("set_priority"), id: uuid, priority: z.enum(priorities) }),
  z.object({ action: z.literal("set_target_date"), id: uuid, target_date: z.iso.date() }),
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
