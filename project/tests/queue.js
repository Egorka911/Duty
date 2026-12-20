import "./smart";
import "./team.mjs";
import "./planner";
import { addDaysISO } from "../src/dates";
import { distribution, countDay } from "../src/distribution";
const runScheduleGenerator = (...args) =>
  distribution(maxShiftsPerWeek).runScheduleGenerator(...args);
const candidates = (...args) =>
  distribution(maxShiftsPerWeek).candidates(...args);
const regular = (...args) => distribution(maxShiftsPerWeek).regular(...args);
const assert = require("node:assert/strict");
let maxShiftsPerWeek = 0;
const start = "2026-12-16",
  d = (n) => addDaysISO(start, n),
  people = Array.from({ length: 23 }, (_, i) => ({
    id: "m" + i,
    status: "ACTIVE",
    squad: i % 3,
    fullName: "x" + i,
    absences: [],
  }));
const task = (memberId, extra = {}) => ({
  id: "1",
  memberId,
  title: "A",
  ...extra,
});
const generate = (n, days, count, history = {}, p = people, keep = false) =>
  runScheduleGenerator(
    history,
    keep,
    start,
    days,
    p.slice(0, n),
    [{ title: "A", count }],
    false,
  ).updatedSchedules;
let history = { [d(-1)]: { batteryDutyIds: ["m0"] } };
assert.equal(generate(1, 2, 1, history)[start].slots[0].memberId, null);
assert.equal(generate(1, 2, 1, history)[d(1)].slots[0].memberId, "m0");
const yesterday = (extra) => ({ [d(-1)]: { slots: [task("m0", extra)] } });
assert.equal(generate(2, 1, 1, yesterday())[start].slots[0].memberId, "m1");
assert.equal(generate(1, 1, 1, yesterday())[start].slots[0].memberId, "m0");
assert.deepEqual(
  generate(5, 1, 1, yesterday({ isPenalty: true }))[start],
  generate(5, 1, 1)[start],
);
assert.deepEqual(
  generate(5, 1, 1, { [d(-31)]: { slots: [task("m1")] } })[start],
  generate(5, 1, 1)[start],
);
for (const flag of ["isManual", "isPenalty", "locked"]) {
  const source = { [start]: { slots: [task("m0", { [flag]: true })] } };
  assert.deepEqual(generate(4, 1, 1, source)[start].slots, source[start].slots);
}
const returning = structuredClone(people);
returning[0].absences = [{ from: d(-30), to: d(-1) }];
assert.equal(
  candidates(yesterday(), start, "A", returning.slice(0, 2), new Set()).find(
    (m) => m.id === "m1",
  ).total30,
  0,
);
assert.equal(
  candidates(
    { [d(-2)]: { slots: [task("m1")] } },
    start,
    "A",
    returning.slice(0, 2),
    new Set(),
  )[0].id,
  "m0",
);
maxShiftsPerWeek = 1;
for (const t of [-2, 3])
  assert.equal(
    generate(1, 1, 1, { [d(t)]: { slots: [task("m0")] } })[start].slots[0]
      .memberId,
    null,
  );
maxShiftsPerWeek = 0;
let worst = 0;
for (let n = 1; n <= 23; n++)
  for (const count of [1, 3, 4]) {
    const g = generate(n, 30, count),
      totals = people
        .slice(0, n)
        .map((m) =>
          Object.values(g).reduce((a, v) => a + countDay(v, m.id), 0),
        );
    for (const [k, v] of Object.entries(g)) {
      const ids = v.slots.map((s) => s.memberId).filter(Boolean);
      assert.equal(ids.length, Math.min(n, count));
      assert.equal(new Set(ids).size, ids.length);
      if (n >= count * 2)
        for (const id of ids) assert.ok(!regular(g[addDaysISO(k, -1)], id));
    }
    worst = Math.max(worst, Math.max(...totals) - Math.min(...totals));
  }
console.log("69 simulations, worst spread", worst);
assert.equal(worst, 1);
const past = Object.fromEntries(
  Array.from({ length: 30 }, (_, i) => [
    d(-i - 1),
    { slots: [task("m" + ((i % 2) + 1))] },
  ]),
);
const returned = generate(3, 10, 1, past, returning);
const numbers = returning
  .slice(0, 3)
  .map((m) =>
    Array.from({ length: 10 }, (_, i) => countDay(returned[d(i)], m.id)).reduce(
      (a, b) => a + b,
    ),
  );
console.log("After absence", numbers);
assert.ok(Math.max(...numbers) - Math.min(...numbers) <= 1);
const same = generate(10, 30, 3);
assert.deepEqual(
  same,
  generate(
    10,
    30,
    3,
    {},
    people.map((m) => ({ ...m, squad: 4, fullName: "zz" })),
  ),
);
assert.deepEqual(same, generate(10, 30, 3, same));
const unavailable = people
  .slice(0, 2)
  .map((m) => ({ ...m, status: "INACTIVE" }));
assert.equal(generate(2, 1, 1, {}, unavailable)[start].slots[0].memberId, null);

{
  const people = [
    { id: "one", squad: 1, excluded: ["B"], status: "ACTIVE" },
    { id: "two", squad: 2, status: "ACTIVE" },
  ];
  const opts = {
    rest: 1,
    repeat: 3,
    squads: { C: "2" },
    balanceSpecial: true,
    holidays: [d(0), d(7)],
  };
  const run = distribution(0, opts).candidates;
  const prev = { [d(0)]: { slots: [task("two")] } };
  const ids = (n, title) =>
    run(prev, d(n), title, people, new Set()).map((m) => m.id);
  assert.deepEqual(ids(1, "C"), []);
  assert.deepEqual(ids(2, "A"), ["one"]);
  assert.deepEqual(ids(2, "B"), ["two"]);
  assert.deepEqual(ids(4, "C"), ["two"]);
  assert.equal(ids(7, "A")[0], "one");
  console.log("Rest, repeat, exclusions, squad and holidays OK");
}

import {mergeIndependent} from "../src/merge"
import {parseRows as week41} from "../src/scan"
const probe=week41("Понедельник\n08:00–09:00 Тема 12\nВторник\n08:00–09:00 История", "2026-12-23")
if(probe[0].item.title!=="Тема 12"||probe[1].date!=="2026-12-22")throw Error("week import")
const empty41={schedules:{}},a41={schedules:{a:{planner:[1]}}},b41={schedules:{b:{planner:[2]}}}
if(!mergeIndependent(empty41,a41,b41)?.schedules.a||mergeIndependent(empty41,a41,a41))throw Error("merge")
