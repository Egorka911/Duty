import { addDaysISO, inAbsence } from "./dates";
export const validateSchedule = (scheduleMap, memberList) => {
  const errors = [];
  let emptySlots = 0;
  const memberIds = new Set(memberList.map((m) => m.id));
  const memberById = new Map(memberList.map((m) => [m.id, m]));
  Object.entries(scheduleMap).forEach(([date, day]) => {
    const assignedToday = new Set();
    (day.batteryDutyIds || []).forEach((id) => {
      if (!memberIds.has(id)) errors.push(`${date}: неизвестный ${id}`);
      if (assignedToday.has(id)) errors.push(`${date}: двойное ${id}`);
      assignedToday.add(id);
      if (
        scheduleMap[addDaysISO(date, -1)]?.batteryDutyIds?.includes(id) ||
        inAbsence(memberById.get(id), date)
      )
        errors.push(date + " · конфликт наряда");
    });
    (day.slots || []).forEach((slot) => {
      if (!slot.memberId) {
        emptySlots++;
        return;
      }
      if (!memberIds.has(slot.memberId))
        errors.push(`${date}: неизвестный ${slot.memberId}`);
      if (assignedToday.has(slot.memberId))
        errors.push(`${date}: двойное ${slot.memberId}`);
      assignedToday.add(slot.memberId);
      const m = memberById.get(slot.memberId);
      if (
        scheduleMap[addDaysISO(date, -1)]?.batteryDutyIds?.includes(
          slot.memberId,
        )
      )
        errors.push(date + " · обязательный отдых");
      if (m && inAbsence(m, date))
        errors.push(`${date}: назначен отсутствующий ${m.fullName}`);
    });
  });
  return { errors, emptySlots };
};
export const countDay = (day, id) =>
  Number(!!day?.batteryDutyIds?.includes(id)) +
  (day?.slots || []).filter((s) => s.memberId === id && !s.isPenalty).length;
export function special(d, rules = {}) {
  if (rules.holidays?.includes(d)) return "holiday";
  return [0, 6].includes(new Date(d + "T12:00").getDay())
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
      if (i <= Math.max(rules.rest || 0, m.rest || 0) && countDay(day, m.id))
        return "Минимальный отдых";
      if (!penalty && i <= rules.repeat && regular(day)) return "Повтор задачи";
    }
  }
  return "";
}
export function distribution(maxShiftsPerWeek = 0, rules = {}, variant = 0) {
  const fixed = (s) => s.locked || s.isPenalty || (s.isManual && s.memberId);
  const regular = (day, id) =>
    day?.batteryDutyIds?.includes(id) ||
    day?.slots?.some((s) => s.memberId === id && !s.isPenalty);
  const candidates = (map, date, title, people, busy, penalty = false) => {
    const prev = map[addDaysISO(date, -1)],
      next = map[addDaysISO(date, 1)];
    const monday = addDaysISO(
      date,
      -((new Date(date + "T12:00").getDay() + 6) % 7),
    );
    const entries = people.map((m, i) => ({
      m,
      i,
      special: 0,
      total: 0,
      role: 0,
      credit: 0,
      gap: 31,
      week: 0,
    }));
    let cursor = Math.floor(Date.parse(date) / 86400000) % people.length;
    for (let back = 30; back >= 1; back--) {
      const d = addDaysISO(date, -back),
        day = map[d];
      if (!day) continue;
      const shifts = [
        ...(day.batteryDutyIds || []),
        ...(day.slots || [])
          .filter((s) => s.memberId && !s.isPenalty)
          .map((s) => s.memberId),
      ];
      if (!shifts.length) continue;
      const available = people.filter(
        (m) => m.status === "ACTIVE" && !inAbsence(m, d),
      ).length;
      const last = people.findIndex((m) => m.id === shifts[shifts.length - 1]);
      if (last >= 0) cursor = (last + 1) % people.length;
      for (const e of entries) {
        const n = countDay(day, e.m.id);
        if (n) {
          e.total += n;
          if (
            rules.balanceSpecial &&
            special(date, rules) !== "weekday" &&
            special(d, rules) === special(date, rules)
          )
            e.special += n;
          e.gap = back;
          e.role += (day.slots || []).filter(
            (s) => s.memberId === e.m.id && !s.isPenalty && s.title === title,
          ).length;
        } else if (inAbsence(e.m, d) && available)
          e.credit += shifts.length / available;
      }
    }
    const list = [];
    for (const e of entries) {
      const { m } = e;
      if (
        m.status !== "ACTIVE" ||
        inAbsence(m, date) ||
        busy.has(m.id) ||
        restriction(map, date, m, title, rules, penalty) ||
        prev?.batteryDutyIds?.includes(m.id)
      )
        continue;
      if (maxShiftsPerWeek && !penalty) {
        for (let j = 0; j < 7; j++) {
          const d = addDaysISO(monday, j);
          if (d !== date) e.week += countDay(map[d], m.id);
        }
        if (e.week >= maxShiftsPerWeek) continue;
      }
      e.score = Math.round((e.total + e.credit) * 10000);
      e.repeat = !penalty && !!regular(prev, m.id);
      e.next = !penalty && !!regular(next, m.id);
      e.adj = Number(e.repeat) + Number(e.next);
      e.turn = (e.i - cursor + people.length * 3 - variant) % people.length;
      list.push(e);
    }
    list.sort(
      (a, b) =>
        a.adj - b.adj ||
        a.special - b.special ||
        (variant === 2 ? a.role - b.role : 0) ||
        a.score - b.score ||
        b.gap - a.gap ||
        a.role - b.role ||
        a.turn - b.turn,
    );
    return list.map((e, i) => {
      const other = list[i + 1];
      const why = !other
        ? "Единственный доступный кандидат"
        : e.adj !== other.adj
          ? "Меньше смежных смен"
          : e.special !== other.special
            ? "Меньше смен в такие дни"
            : variant === 2 && e.role !== other.role
              ? "Реже выполнял эту задачу"
              : e.score !== other.score
                ? "Меньше нагрузка"
                : e.gap !== other.gap
                  ? "Больше отдых"
                  : e.role !== other.role
                    ? "Реже выполнял эту задачу"
                    : "Ротация при равенстве";
      return {
        ...e.m,
        why:
          why +
          " · за 30 дней " +
          e.total +
          " смен, из них по этой задаче " +
          e.role +
          (e.credit
            ? " · поправка за отсутствие +" + e.credit.toFixed(2)
            : "") +
          " · отдых " +
          (e.gap === 31 ? "30+" : e.gap - 1) +
          " дн.",
        adj: e.adj,
        total30: e.total,
      };
    });
  };
  const runScheduleGenerator = (
    base,
    keep,
    start,
    len,
    people,
    templates,
    onlyExisting = false,
  ) => {
    const updated = JSON.parse(JSON.stringify(base)),
      dates = [];
    for (let i = 0; i < len; i++) {
      const date = addDaysISO(start, i),
        day = updated[date] || { date, batteryDutyIds: [] };
      if (onlyExisting && !day.slots?.length) continue;
      dates.push(date);
      if (!day.slots?.length)
        day.slots = templates.flatMap((t, j) =>
          Array.from({ length: t.count }, (_, k) => ({
            date,
            id: date + "_" + j + "_" + k,
            title: t.title,
            isManual: false,
            isPenalty: false,
            locked: false,
            memberId: null,
          })),
        );
      if (!keep)
        for (const slot of day.slots)
          if (!fixed(slot))
            Object.assign(slot, {
              memberId: null,
              reason: null,
              isManual: false,
            });
      updated[date] = day;
    }
    for (const d of dates) {
      const day = updated[d],
        used = new Set([
          ...(day.batteryDutyIds || []),
          ...day.slots.map((s) => s.memberId),
        ]);
      for (const s of day.slots) {
        if (s.memberId || fixed(s)) continue;
        const pick = candidates(updated, d, s.title, people, used)[0];
        s.memberId = pick?.id || null;
        s.reason = pick?.why || null;
        s.unassignedReason = pick
          ? null
          : "Нет свободных с учётом отдыха, отсутствий и лимита";
        if (pick) used.add(pick.id);
      }
    }
    return { updatedSchedules: updated };
  };
  return { fixed, regular, candidates, runScheduleGenerator };
}
