import { dateKey } from "../_shared/team.mjs";
export function events(now, state, id, previous) {
  const zone = "Europe/Moscow",
    today = dateKey(now, zone),
    tomorrow = dateKey(+now + 86400000, zone);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  const work = (d) =>
    d?.slots?.some((s) => String(s.memberId) === id) ||
    d?.batteryDutyIds?.map(String).includes(id);
  const tasks = (d) =>
    (d?.planner || []).filter(
      (t) => t.kind === "task" && t.memberId === id && !t.done,
    );
  const lessons = (d) =>
    (d?.planner || []).filter((t) => t.kind === "lesson" && !t.cancelled);
  const days = state.schedules,
    day = days[today],
    result = [];
  if (hour >= 7 && hour < 11)
    result.push([
      "morning/" + today,
      "Сегодня занятий — " +
        lessons(day).length +
        ", поручений — " +
        tasks(day).length +
        (work(day) ? ". Есть дежурство." : "."),
    ]);
  if (hour >= 17 && work(days[tomorrow]))
    result.push([
      "duty/" + tomorrow,
      "Завтра дежурство. Подтвердите ознакомление в Duty.",
    ]);
  if (hour >= 15 && tasks(day).length)
    result.push([
      "due/" + today,
      "Сегодня истекает срок поручений — " + tasks(day).length + ".",
    ]);
  if (previous) {
    const plan = (s) =>
      Object.keys(s.schedules)
        .filter((d) => d >= today)
        .sort()
        .flatMap((d) => {
          const v = s.schedules[d];
          return [
            ...lessons(v).map((l) => [
              d,
              l.start,
              l.end,
              l.title,
              l.place,
              l.teacher,
            ]),
            ...(v.slots || [])
              .filter((t) => t.memberId)
              .map((t) => [d, t.id, t.title, t.memberId]),
            ...(v.batteryDutyIds || []).map((x) => [d, x]),
          ];
        });
    const signature = JSON.stringify(plan(state));
    if (JSON.stringify(plan(previous)) !== signature)
      result.push([
        "schedule",
        "Расписание изменилось. Проверьте обновления в Duty.",
        signature,
      ]);
    for (const [d, day] of Object.entries(days)) {
      const before = tasks(previous.schedules[d]);
      for (const t of tasks(day))
        if (!before.some((x) => x.id === t.id))
          result.push([
            "task/" + d + "/" + t.id,
            "Вам назначено поручение. Срок — " + d + ".",
          ]);
    }
  }
  return result;
}
