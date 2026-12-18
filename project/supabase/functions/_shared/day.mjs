// The same clock and titles are used by the dashboard, Android and Telegram.
export const battery = "Наряд по батарее";
export function shifts(day, id, rules = {}) {
  if (!id) return [];
  return [
    ...(day?.slots || []).filter(
      (s) => s.memberId != null && String(s.memberId) === id,
    ),
    ...(day?.batteryDutyIds?.map(String).includes(id)
      ? [{ id: "battery", title: battery }]
      : []),
  ]
    .map((s) => ({ ...s, ...rules.hours?.[s.title] }))
    .sort((a, b) => (a.start || "24").localeCompare(b.start || "24"));
}
export function overnight(job) {
  return !!job.start && !!job.end && job.end <= job.start;
}
export function intervals(day, previous, id, rules) {
  return [
    ...shifts(previous, id, rules)
      .filter((x) => overnight(x) && x.end > "00:00")
      .map((x) => ({ ...x, start: "00:00", continued: true })),
    ...shifts(day, id, rules).map((x) =>
      overnight(x) ? { ...x, end: "24:00" } : x,
    ),
  ];
}
export function classes(day) {
  return (day?.planner || [])
    .filter((x) => x.kind === "lesson" && !x.cancelled)
    .sort((a, b) => a.start.localeCompare(b.start));
}
export function briefing(state, date, id) {
  const day = state.schedules[date],
    list = classes(day),
    first = list[0];
  const due = Object.entries(state.schedules)
    .filter(([d]) => d <= date)
    .flatMap(([, v]) => v.planner || [])
    .filter((x) => x.kind === "task" && x.memberId === id && !x.done);
  const jobs = intervals(
    day,
    state.schedules[
      new Date(Date.parse(date) - 86400000).toISOString().slice(0, 10)
    ],
    id,
    state.hub?.rules,
  );
  const when = new Date(date + "T12:00Z").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return [
    "📅 Завтра, " + when,
    "📚 Занятий — " + list.length,
    ...(first
      ? ["🕗 " + first.start + " — " + first.title, "📍 " + first.place]
      : []),
    "📋 Открытых поручений до конца дня — " + due.length,
    ...(jobs.length
      ? jobs.map(
          (x) =>
            "🛡 " +
            [x.continued ? "До " + x.end : x.start, x.title]
              .filter(Boolean)
              .join(" · "),
        )
      : ["🟢 В наряд не назначен"]),
  ]
    .join("\n")
    .slice(0, 3900);
}
