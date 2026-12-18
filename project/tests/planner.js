import assert from "node:assert/strict";
import { changeEntry, entries, board } from "../src/planData";
import { distribution, countDay } from "../src/distribution";

const date = "2026-12-31",
  tomorrow = "2027-01-01";
const team = [
  { id: 1, status: "ACTIVE" },
  { id: "b", status: "ACTIVE" },
];
const legacy = {
  [date]: { date, slots: [], note: "Старт", batteryDutyIds: ["b"] },
};
const task = {
  id: "t",
  kind: "task",
  memberId: "1",
  title: "Собрать книги",
  done: false,
};
const lesson = {
  id: "l",
  kind: "lesson",
  start: "09:00",
  end: "10:30",
  title: "История",
  teacher: "Тест",
  place: "Зал",
};
const note = { id: "n", kind: "note", title: "Книги" };
const add = (data, item, day = date) =>
  changeEntry(data, team, null, { date: day, item });
const result = add(add(add(legacy, task), lesson), note);
assert.equal(entries(legacy[date]).length, 1);
assert.deepEqual(
  entries(result[date]).map((e) => e.title),
  ["Старт", task.title, lesson.title, note.title],
);
assert.deepEqual(result[date].batteryDutyIds, ["b"]);
assert.equal(countDay(result[date], 1), 0);
const { updatedSchedules } = distribution(0).runScheduleGenerator(
  result,
  false,
  date,
  1,
  team,
  [{ title: "Дежурный", count: 1 }],
);
assert.deepEqual(updatedSchedules[date].planner, result[date].planner);
assert.throws(() => add(legacy, task, "2026-02-31"), /дату/);
assert.throws(() => add(legacy, { ...task, memberId: "gone" }), /курсанта/);
assert.throws(() => add(legacy, { ...lesson, end: "08:30" }), /Конец/);
assert.throws(() => add(legacy, { ...lesson, teacher: " " }), /преподавателя/);
assert.throws(() => add(legacy, { ...note, title: "  " }), /текст/);
const done = { ...task, memberId: "b", done: true };
const moved = changeEntry(
  result,
  team,
  { date, item: task },
  { date: tomorrow, item: done },
);
assert.deepEqual(moved[tomorrow].slots, []);
assert.deepEqual(board(moved, "b", "done"), [{ date: tomorrow, item: done }]);
assert.equal(board(moved, "1", "").length, 0);
assert.deepEqual(board(add(moved, task), "", "open"), [{ date, item: task }]);
assert.equal(board(add(moved, task), "", "").length, 2);
assert.throws(
  () => changeEntry(moved, team, { date, item: task }, null),
  /изменилась/,
);
assert.throws(
  () => changeEntry(moved, team, { date: tomorrow, item: task }, null),
  /изменилась/,
);
const removed = changeEntry(moved, team, { date: tomorrow, item: done }, null);
assert.deepEqual(board(removed, "", ""), []);
assert.equal(removed[date].note, "Старт");
console.log(
  "Planner: dates, validation, legacy notes, duty isolation, filters, move and delete OK",
);
