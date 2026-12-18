import assert from "node:assert/strict";
import { parseRows, importRows } from "../src/scan";
import { conflicts } from "../src/conflicts";
import { events } from "../supabase/functions/duty-notify/events.mjs";
import {
  respond,
  participantView,
} from "../supabase/functions/_shared/team.mjs";
const date = "2026-12-19";
const input =
  "8.30–10.00 География Иванов И. И. Ауд. 305\n10:00-11:40 Математика | Тест | Зал";
const rows = parseRows(input, date);
assert.equal(rows.length, 2);
assert.equal(rows[0].item.teacher, "Иванов И. И.");
assert.equal(rows[0].item.place, "Ауд. 305");
assert.equal(rows[0].item.start, "08:30");
const members = ["a", "b", "c", "d"].map((id, i) => ({
  id,
  status: "ACTIVE",
  fullName: id,
  squad: i === 3 ? 2 : 1,
}));
const slot = (id, memberId) => ({ id, memberId, title: "Смена" });
const old = { [date]: { slots: [slot("s", "a"), slot("t", "b")] } };
const schedules = importRows(old, members, rows);
assert.equal(old[date].planner, undefined);
assert.throws(() => importRows(schedules, members, rows));
assert.throws(() =>
  importRows(old, members, parseRows("12:30-11:30 История | Тест | Зал", date)),
);
const rules = { hours: { Смена: { start: "11:40", end: "13:00" } } };
assert.equal(conflicts(schedules[date], date, members, rules).length, 0);
rules.hours["Смена"].start = "11:39";
assert.equal(conflicts(schedules[date], date, members, rules).length, 2);
const absent = { ...members[0], absences: [{ from: date, to: date }] };
assert.equal(conflicts(schedules[date], date, [absent], rules).length, 3);
const night = { hours: { Смена: { start: "20:00", end: "09:00" } } };
assert.equal(conflicts(schedules[date], date, members, night).length, 0);
assert.equal(
  conflicts(schedules[date], date, members, night, old[date]).length,
  2,
);
const time = new Date("2026-12-18T16:01:00Z");
const state = { schedules, members, hub: { rules } };
const digest = (id) =>
  events(time, state, id).find(([k]) => k === "duty/" + date)[1];
assert.match(digest("c"), /не назначен/);
assert.match(digest("a"), /08:30 — География\n📍 Ауд. 305/);
assert.match(digest("a"), /11:39 · Смена/);
const altered = structuredClone(state);
altered.schedules[date].slots.pop();
assert.ok(!events(time, state, "a", altered).some(([k]) => k === "schedule"));
assert.ok(events(time, state, "b", altered).some(([k]) => k === "schedule"));
const run = (memberId, role, input) =>
  Object.assign(state, respond(state, { memberId, role }, input, date));
const view = (member_id, duty_role = "cadet") =>
  participantView(state, { member_id, duty_role });
const photo = "data:image/jpeg;base64,/9j/AA==";
run("a", "cadet", { kind: "portrait", photo, memberId: "b" });
assert.equal(view("a").hub.portraits.a, photo);
assert.deepEqual(view("b").hub.portraits, {});
assert.throws(() =>
  run("a", "cadet", { kind: "portrait", photo: "javascript:0" }),
);
run("a", "cadet", { kind: "swap", id: "s", date, to: date, other: "t" });
const id = state.hub.swaps[0].id;
const authorize = { kind: "approveSwap", id };
assert.throws(() => run("c", "leader", authorize));
run("b", "cadet", { kind: "swapReply", id, accept: true });
assert.equal(view("d", "leader").hub.swaps.length, 0);
assert.equal(view("c", "leader").hub.swaps.length, 1);
assert.throws(() => run("a", "deputy", authorize));
assert.throws(() => run("c", "leader", authorize)); // overlaps a lesson
state.hub.rules.hours["Смена"].start = "12:00";
assert.throws(() => run("d", "leader", authorize));
assert.throws(() => run("c", "cadet", authorize));
run("c", "leader", authorize);
assert.equal(state.schedules[date].slots[0].memberId, "b");
assert.throws(() => run("c", "leader", authorize));
console.log(
  "Smart day: photo rows, overlap boundaries, summary, privacy and squad approval OK",
);
