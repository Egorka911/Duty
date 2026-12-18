import { dateKey } from "../_shared/team.mjs";
import { classes, shifts, briefing } from "../_shared/day.mjs";
export function events(now, state, id, previous) {
  const zone = state.hub?.zone || "Europe/Moscow",
    today = dateKey(now, zone),
    tomorrow = new Date(Date.parse(today) + 86400000)
      .toISOString()
      .slice(0, 10);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  const tasks = (d) =>
    (d?.planner || []).filter(
      (t) => t.kind === "task" && t.memberId === id && !t.done,
    );
  const days = state.schedules,
    day = days[today],
    result = [];
  const jobs = (s, d) => shifts(s.schedules[d], id, s.hub?.rules);
  if (hour >= 7 && hour < 11)
    result.push([
      "morning/" + today,
      "Сегодня занятий — " +
        classes(day).length +
        ", поручений — " +
        tasks(day).length +
        (jobs(state, today).length ? ". Есть дежурство." : "."),
    ]);
  if (hour >= 19)
    result.push(["duty/" + tomorrow, briefing(state, tomorrow, id)]);
  if (hour >= 15 && tasks(day).length)
    result.push([
      "due/" + today,
      "Сегодня истекает срок поручений — " + tasks(day).length + ".",
    ]);
  if (!previous) return result;
  const changes = [];
  for (const d of [
    ...new Set([...Object.keys(days), ...Object.keys(previous.schedules)]),
  ].sort()) {
    const before = tasks(previous.schedules[d]);
    for (const t of tasks(days[d]))
      if (!before.some((x) => x.id === t.id))
        result.push([
          "task/" + d + "/" + t.id,
          "Вам назначено поручение. Срок — " + d + ".",
        ]);
    if (d < today) continue;
    const plan = (s) => [
      classes(s.schedules[d]).map((l) => [
        l.start,
        l.end,
        l.title,
        l.place,
        l.teacher,
      ]),
      jobs(s, d).map((t) => [t.id, t.title, t.start, t.end]),
    ];
    const old = plan(previous),
      next = plan(state);
    if (JSON.stringify(old) !== JSON.stringify(next)) {
      const reassigned = JSON.stringify(old[1]) !== JSON.stringify(next[1]);
      changes.push([
        d,
        next,
        reassigned
          ? next[1].length
            ? "Назначение в наряд"
            : "Наряд снят"
          : "Изменение занятий",
      ]);
    }
  }
  if (changes.length)
    result.push([
      "schedule",
      changes
        .slice(0, 4)
        .map(([d, , label]) => label + " · " + d)
        .join("\n") + "\nПроверьте расписание в Duty.",
      JSON.stringify(changes),
    ]);
  for (const post of state.hub?.posts || [])
    if (
      !post.hidden &&
      (!post.until || post.until >= today) &&
      post.author !== id &&
      !previous.hub?.posts?.some((p) => p.id === post.id)
    )
      result.push([
        "post/" + post.id,
        (post.urgent ? "Срочное объявление" : "Новое объявление") +
          " в Duty. Подтвердите прочтение.",
      ]);
  for (const swap of state.hub?.swaps || [])
    if (
      [swap.from, swap.peer].includes(id) &&
      !previous.hub?.swaps?.some(
        (s) => s.id === swap.id && s.status === swap.status,
      )
    )
      result.push([
        "swap/" + swap.id + "/" + swap.status,
        "Обмен дежурствами · " +
          swap.date +
          " ↔ " +
          swap.to +
          ". Проверьте статус в Duty.",
      ]);
  return result;
}
