// Calendar dates have no local offset. Keep server and browser week boundaries identical.
const addDaysISO = (d, n) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
export const countDay = (day, id) =>
  Number(!!day?.batteryDutyIds?.includes(id)) +
  (day?.slots || []).filter((s) => s.memberId === id && !s.isPenalty).length;
export function special(d, rules = {}) {
  if (rules.holidays?.includes(d)) return "holiday";
  return [0, 6].includes(new Date(d + "T12:00Z").getUTCDay())
    ? "weekend"
    : "weekday";
}
export function restriction(map, d, m, title, rules = {}, penalty = false) {
  if (!m) return "Нет курсанта";
  if (m.excluded?.includes(title)) return "Ограничение курсанта";
  if (rules.squads?.[title] && String(m.squad) !== rules.squads[title])
    return "Другое отделение";
  const regular = (day) =>
    (title === "Наряд по батарее" && day?.batteryDutyIds?.includes(m.id)) ||
    day?.slots?.some(
      (s) => s.memberId === m.id && !s.isPenalty && s.title === title,
    );
  for (
    let i = 1;
    i <= Math.max(rules.rest || 0, m.rest || 0, rules.repeat || 0);
    i++
  ) {
    for (const sign of [-1, 1]) {
      const day = map[addDaysISO(d, sign * i)];
      if (
        !penalty &&
        i <= Math.max(rules.rest || 0, m.rest || 0) &&
        countDay(day, m.id)
      )
        return "Минимальный отдых";
      if (!penalty && i <= rules.repeat && regular(day)) return "Повтор задачи";
    }
  }
  return "";
}
