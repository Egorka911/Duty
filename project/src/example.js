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
  days[today].planner = [
    {
      id: "reading",
      kind: "lesson",
      start: "08:30",
      end: "10:00",
      title: "Топографические карты",
      teacher: "А. В. Горин",
      notes: "Масштаб карты и условные обозначения.",
      homework: "Повторить обозначения рельефа.",
      place: "Аудитория 214",
    },
    {
      id: "sport",
      kind: "lesson",
      start: "10:15",
      end: "11:45",
      title: "Командная эстафета",
      teacher: "В. Н. Полевой",
      place: "Спортзал",
    },
    {
      id: "maps",
      kind: "task",
      title: "Подготовить карты к занятию",
      memberId: String(team[0].id),
      done: false,
    },
    { id: "shoes", kind: "note", title: "В спортзал взять сменную обувь." },
  ];
  days[addDaysISO(today, 1)].planner = [
    {
      id: "algebra",
      kind: "lesson",
      start: "08:30",
      end: "10:00",
      title: "Высшая математика",
      teacher: "И. С. Ларин",
      place: "Аудитория 305",
    },
    {
      id: "books",
      kind: "task",
      title: "Вернуть учебники в библиотеку",
      memberId: String(team[1].id),
      done: false,
    },
  ];
  return days;
}
