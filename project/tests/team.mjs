import assert from "node:assert/strict";
import { respond, attachment, acknowledged } from "../supabase/functions/_shared/team.mjs";
import { events } from "../supabase/functions/duty-notify/events.mjs";
const date = "2026-12-19",
  to = "2026-12-20";
const members = ["a", "b", "c"].map((id, i) => ({
  id,
  squad: i === 2 ? 2 : 1,
  status: "ACTIVE",
}));
const task = {
  kind: "task",
  id: "t",
  memberId: "a",
  done: false,
  title: "Задание",
};
let state = {
  members,
  schedules: {
    [date]: { date, planner: [task], slots: [{ id: "s", memberId: "a" }] },
    [to]: { date: to, slots: [{ id: "v", memberId: "b" }] },
  },
};
const apply = (memberId, role, input) => {
  state = { ...state, ...respond(state, { memberId, role }, input, date) };
};
const go = (member, stage, role = "cadet") =>
  apply(member, role, { kind: "task", date, id: "t", stage });
assert.throws(() => go("b", "active"));
go("a", "active");
assert.throws(() => go("a", "done"));
go("a", "review");
assert.throws(() => go("c", "done", "leader"));
go("b", "active", "leader");
go("a", "review");
go("c", "done", "deputy");
assert.equal(state.schedules[date].planner[0].done, true);
assert.equal(task.done, false);
assert.throws(() =>
  attachment({ name: "x", data: "data:text/plain;base64,eA==" }),
);
const post = {
  kind: "post",
  title: "Вопрос",
  options: ["Да", "Нет"],
  until: date,
};
assert.throws(() => apply("a", "cadet", post));
apply("b", "leader", post);
const id = state.hub.posts[0].id;
apply("a", "cadet", { kind: "vote", id, vote: 0 });
apply("a", "cadet", { kind: "vote", id, vote: 1 });
assert.deepEqual(state.hub.posts[0].reads, ["a"]);
assert.equal(state.hub.posts[0].votes.a, 1);
apply("a", "cadet", { kind: "ack", id: "s", date });
assert.throws(() => apply("b", "cadet", { kind: "ack", id: "s", date }));
apply("a", "cadet", { kind: "swap", id: "s", date, to, other: "v" });
const reply = { kind: "swapReply", id: state.hub.swaps[0].id, accept: true };
assert.throws(() => apply("c", "cadet", reply));
apply("b", "cadet", reply);
assert.equal(state.hub.swaps[0].status, "agreed");
assert.equal(state.schedules[date].slots[0].memberId, "a");
const morning = new Date("2026-12-19T05:00:00Z");
const evening = new Date("2026-12-19T16:00:00Z");
assert.ok(events(morning, state, "a").some(([x]) => x.startsWith("morning/")));
assert.ok(events(evening, state, "b").some(([x]) => x.startsWith("duty/")));
state.schedules[date].planner = [task];
const list = events(evening, state, "a", { schedules: {} });
for (const t of ["task/", "due/", "schedule"])
  assert.ok(list.some(([x]) => x.startsWith(t)));
console.log(
  "Team: visibility of actions, review, poll, exchange, reminders OK",
);

import { participantView } from "../supabase/functions/_shared/team.mjs";
state.schedules[date].planner = [{ ...task, thread: [{ comment: "private" }] }];
assert.equal(
  participantView(state, { member_id: "b", duty_role: "cadet" }).schedules[date]
    .planner[0].thread,
  undefined,
);
assert.equal(
  participantView(state, { member_id: "b", duty_role: "leader" }).schedules[
    date
  ].planner[0].thread.length,
  1,
);
assert.equal(state.schedules[date].planner[0].thread.length, 1);

// A shared duty needs one independent acknowledgement per participant.
const batteryDate = "2026-12-21";
state.schedules[batteryDate] = { slots: [], batteryDutyIds: ["a", "b"] };
const ack = { kind: "ack", id: "battery", date: batteryDate };
state.hub.acks[batteryDate + "/battery"] = { who: "a", now: 1 };
apply("b", "cadet", ack);
assert.ok(acknowledged(state.hub.acks, batteryDate, "battery", "a"));
assert.ok(acknowledged(state.hub.acks, batteryDate, "battery", "b"));
assert.throws(() => apply("c", "cadet", ack));
delete state.hub.acks[batteryDate + "/battery"];
apply("a", "cadet", ack);
apply("b", "cadet", ack);
for (const who of ["a", "b"]) {
  const view = participantView(state, { member_id: who, duty_role: "cadet" });
  assert.ok(acknowledged(view.hub.acks, batteryDate, "battery", who));
  assert.ok(acknowledged(state.hub.acks, batteryDate, "battery", who));
  assert.ok(Object.values(view.hub.acks).every((a) => a.who === who));
}
assert.ok(acknowledged(state.hub.acks, date, "s", "a"));
assert.ok(!acknowledged(state.hub.acks, date, "s", "b"));
console.log("Shared battery duty: independent acknowledgements and legacy reads OK");
