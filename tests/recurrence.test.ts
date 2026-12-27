import test from "node:test";
import assert from "node:assert/strict";
import { dayInZone, nextOccurrence, sameRule, shiftDate } from "../lib/recurrence";
import { myDayState } from "../lib/my-day";

test("month end clamps in February and returns to the original day", () => {
  const rule = {kind:"monthly",date:31} as const;
  const next = (date:string) => nextOccurrence(rule,"2023-01-31",date);
  assert.equal(next("2023-02-01"),"2023-02-28");
  assert.equal(next("2024-02-01"),"2024-02-29");
  assert.equal(next("2024-03-01"),"2024-03-31");
  assert.equal(next("2025-01-01"),"2025-01-31");
});

test("weekdays skip weekends and selected weekdays include the first matching date", () => {
  assert.ok(sameRule({kind:"weekly",days:[1,4]}, {kind:"weekly",days:[4,1]}));
  const saturday = "2026-12-26";
  assert.equal(nextOccurrence({kind:"weekdays"},saturday,saturday),"2026-12-28");
  assert.equal(nextOccurrence({kind:"weekly",days:[0,3]},saturday,saturday),"2026-12-27");
  assert.equal(nextOccurrence({kind:"weekly",days:[0,3]},saturday,"2026-12-30"),"2026-12-30");
});

test("custom intervals stay anchored across daylight saving and resuming", () => {
  const rule = {kind:"custom",every:2,unit:"weeks"} as const;
  assert.equal(nextOccurrence(rule,"2026-03-01","2026-03-09"),"2026-03-15");
  assert.equal(nextOccurrence(rule,"2026-03-01","2026-04-01"),"2026-04-12");
  assert.ok(sameRule(rule,{unit:"weeks",kind:"custom",every:2}));
  assert.equal(shiftDate("2026-12-31",1),"2027-01-01");
  const instant = new Date("2026-03-09T04:30Z");
  assert.equal(dayInZone("America/New_York",instant),"2026-03-09");
  assert.equal(dayInZone("America/Los_Angeles",instant),"2026-03-08");
});

test("only one-off open tasks carry forward", () => {
  const task = {my_days:["2026-12-25"],status:"To do" as const,series_id:"series"};
  assert.equal(myDayState(task,"2026-12-25"),"planned");
  assert.equal(myDayState(task,"2026-12-26"),null);
  assert.equal(myDayState({...task,series_id:null},"2026-12-26"),"carried");
});
