export const toISO = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
export const addDaysISO = (isoStr, days) => {
  const d = new Date(isoStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return toISO(d);
};
export const daysDiff = (a, b) => {
  const tA = new Date(a + "T00:00:00").getTime();
  const tB = new Date(b + "T00:00:00").getTime();
  return Math.round(Math.abs(tA - tB) / 86400000);
};
export const formatRuDate = (iso) => {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("ru-RU", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
};
export const inAbsence = (member, dateStr) => {
  if (!member?.absences) return false;
  return member.absences.some((a) => dateStr >= a.from && dateStr <= a.to);
};

export function monthInfo(date) {
  const [y, m] = date.split("-").map(Number);
  const firstDay = new Date(y, m - 1, 1);
  const daysInMonth = new Date(y, m, 0).getDate();
  const startOffset = (firstDay.getDay() + 6) % 7;
  const datesList = [];
  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    datesList.push(iso);
    cells.push({ dayNum: d, iso });
  }
  const monthTitle = firstDay.toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric",
  });
  return {
    year: y,
    month: m,
    firstDateISO: datesList[0],
    lastDateISO: datesList[datesList.length - 1],
    daysInMonth,
    datesList,
    cells,
    monthTitle,
  };
}
