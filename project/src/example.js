import { addDaysISO } from "./dates";
export function example(today, team) {
  const days = {};
  for (let offset = -10; offset < 15; offset++) {
    const date = addDaysISO(today, offset);
    const slots = ["Дежурный по классу", "Уборка класса", "Расположение"].map(
      (title, i) => ({
        title,
        id: date + "-" + i,
        date,
        memberId: team[(offset * 3 + i + 150) % team.length].id,
        reason:
          "Ротация при равенстве · за 30 дней 2 смен, из них по этой задаче 2 · отдых 4 дн.",
      }),
    );
    days[date] = { date, slots, batteryDutyIds: [] };
  }
  return days;
}
