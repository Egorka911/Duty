import { addDaysISO } from "./dates";

export type Lesson = {
  kind: "lesson";
  start: string;
  end: string;
  title: string;
  teacher: string;
  place: string;
  notes?: string;
  homework?: string;
  cancelled?: boolean;
  file?: { data: string; name: string };
  color?: string;
};
export type Task = {
  kind: "task";
  title: string;
  memberId: string;
  done: boolean;
  stage?: string;
  thread?: any[];
};
export type Entry = (Lesson | Task | { kind: "note"; title: string }) & {
  id: string;
};
export type DatedEntry = { date: string; item: Entry };
type Day = {
  date?: string;
  slots?: unknown[];
  batteryDutyIds?: unknown[];
  note?: string;
  planner?: Entry[];
};
type Schedule = Record<string, Day>;

// Older clients edit the primary note directly on the day.
export function entries(day?: Day): Entry[] {
  const list = day?.planner || [];
  return day?.note
    ? [{ kind: "note", id: "primary", title: day.note }, ...list]
    : list;
}

export function board(schedules: Schedule, person: string, status: string) {
  return Object.keys(schedules)
    .sort()
    .flatMap((date) =>
      entries(schedules[date])
        .filter(
          (item) =>
            item.kind === "task" &&
            (!person || item.memberId === person) &&
            (!status || item.done === (status === "done")),
        )
        .map((item) => ({ date, item })),
    );
}

function ordered(_, v) {
  return v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(
        Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
      )
    : v;
}
function validDate(date: string) {
  return /^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) && addDaysISO(date, 0) === date;
}

export function changeEntry(
  schedules: Schedule,
  members: { id: string | number }[],
  previous: DatedEntry | null,
  next: DatedEntry | null,
) {
  const result = { ...schedules };
  if (previous) {
    const { date, item } = previous;
    const day = result[date];
    const current = entries(day).find((e) => e.id === item.id);
    // JSON storage can reorder fields on the way back from the server.
    if (
      !current ||
      JSON.stringify(current, ordered) !== JSON.stringify(item, ordered)
    )
      throw Error("Запись изменилась. Откройте её заново.");
    result[date] =
      item.id === "primary"
        ? { ...day, note: null }
        : {
            ...day,
            planner: (day.planner || []).filter((e) => e.id !== item.id),
          };
  }
  if (!next) return result;
  const { date, item } = next;
  if (!validDate(date)) throw Error("Выберите дату.");
  if (!item.title.trim()) throw Error("Заполните текст записи.");
  const day: Day = result[date] || { date, slots: [], batteryDutyIds: [] };
  if (item.kind === "lesson") {
    const time = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (
      !time.test(item.start) ||
      !time.test(item.end) ||
      item.end <= item.start
    )
      throw Error("Конец занятия должен быть позже начала.");
    if (!item.teacher.trim() || !item.place.trim())
      throw Error("Укажите преподавателя и место.");
  }
  if (
    item.kind === "task" &&
    !members.some((m) => String(m.id) === item.memberId)
  )
    throw Error("Выберите курсанта из списка.");
  const existing = day.planner || [];
  if (item.id === "primary" && !day.note) {
    result[date] = { ...day, note: item.title };
  } else {
    // Moving a primary note must not overwrite the destination's note.
    const entry =
      item.id === "primary" ? { ...item, id: crypto.randomUUID() } : item;
    if (existing.some((e) => e.id === entry.id))
      throw Error("Запись уже существует.");
    result[date] = { ...day, planner: [...existing, entry] };
  }
  return result;
}
