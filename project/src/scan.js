import { addDaysISO } from "./dates";
import { changeEntry } from "./planData";
export function parseRows(text, date) {
  const monday = addDaysISO(
    date,
    -((new Date(date + "T12:00").getDay() + 6) % 7),
  );
  const days = [
    "понедельник",
    "вторник",
    "среда",
    "четверг",
    "пятница",
    "суббота",
    "воскресенье",
  ];
  return text.split(/\r?\n/).flatMap((line) => {
    const heading = line.toLowerCase().trim();
    const weekday = days.findIndex(
      (day) =>
        heading === day ||
        heading.startsWith(day + " ") ||
        heading.startsWith(day + ":"),
    );
    if (weekday >= 0) date = addDaysISO(monday, weekday);
    const stamp = heading.match(
      /^(?:(?:[а-я]+)\s+)?(?:(\d{4}-\d{2}-\d{2})|(\d{1,2})[./](\d{1,2})[./](\d{4}))(?:\s|$)/,
    );
    if (stamp)
      date =
        stamp[1] ||
        [stamp[4], stamp[3].padStart(2, "0"), stamp[2].padStart(2, "0")].join(
          "-",
        );
    const time = line.match(
      /(\d{1,2})[:.](\d\d)\s*[-–—−\s]+\s*(\d{1,2})[:.](\d\d)/,
    );
    if (!time) return [];
    const rest = line
      .slice(time.index + time[0].length)
      .replace(/^[ |;]+/, "")
      .trim();
    let [title, teacher = "", place = ""] = rest.split(/\s*[|;]\s*|\s{2,}/);
    if (!place) {
      const where = rest.match(
        /(?:ауд(?:итория)?\.?\s*\d+[а-я]?|каб(?:инет)?\.?\s*\d+|спортзал|(?:^|\s)зал|(?:\s{2,}|[;|]\s*)\d{2,4})$/iu,
      );
      place = where?.[0].replace(/^[ |;]+/, "") || "";
      const left = rest.slice(0, where?.index).replace(/[ |;]+$/, "");
      const person = left.match(
        /(?:[А-ЯЁ][а-яё-]+\s+[А-ЯЁ]\.\s*[А-ЯЁ]\.?|[А-ЯЁ]\.\s*[А-ЯЁ]\.\s*[А-ЯЁ][а-яё-]+)$/u,
      );
      teacher = person?.[0] || left.split(/[;|]/)[1]?.trim() || "";
      title = left.slice(0, person?.index).split(/[;|]/)[0].trim();
    }
    return [
      {
        date,
        item: {
          id: crypto.randomUUID(),
          kind: "lesson",
          start: time[1].padStart(2, "0") + ":" + time[2],
          end: time[3].padStart(2, "0") + ":" + time[4],
          title,
          teacher,
          place,
        },
      },
    ];
  });
}
export function importRows(schedules, members, rows) {
  let next = schedules;
  for (const [i, { date, item }] of rows.entries()) {
    try {
      if (
        next[date]?.planner?.some(
          (l) =>
            l.kind === "lesson" &&
            !l.cancelled &&
            l.start === item.start &&
            l.title === item.title,
        )
      )
        throw Error("Уже есть в плане · " + date + " · " + item.title);
      if (
        item.title.length > 300 ||
        item.teacher.length > 100 ||
        item.place.length > 150
      )
        throw Error("Сократите текст полей");
      next = changeEntry(next, members, null, { date, item });
    } catch (e) {
      throw Error("Занятие " + (i + 1) + " · " + e.message);
    }
  }
  return next;
}
export async function scanPhoto(file, signal) {
  if (!file?.type.startsWith("image/") || file.size > 15 * 1024 * 1024)
    throw Error("Выберите фотографию до 15 МБ");
  const bmp = await createImageBitmap(file);
  const c = document.createElement("canvas"),
    scale = Math.min(2, 2200 / Math.max(bmp.width, bmp.height));
  c.width = bmp.width * scale;
  c.height = bmp.height * scale;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const {
    data: pixels,
    width,
    height,
  } = ctx.getImageData(0, 0, c.width, c.height);
  if (signal.aborted) return "";
  const embedded = document.getElementById("engine");
  const url = embedded
    ? URL.createObjectURL(
        new Blob([embedded.textContent], {
          type: "text/javascript",
        }),
      )
    : "./ocr-4.js";
  let worker, timer;
  try {
    worker = new Worker(url);
    return await new Promise((ok, no) => {
      signal.onabort = () => ok("");
      timer = setTimeout(() => no(Error("timeout")), 60000);
      worker.onerror = no;
      worker.onmessage = ({ data }) =>
        data.error ? no(Error(data.error)) : ok(data.text);
      worker.postMessage(
        {
          pixels,
          width,
          height,
        },
        [pixels.buffer],
      );
    });
  } finally {
    clearTimeout(timer);
    worker?.terminate();
    if (embedded) URL.revokeObjectURL(url);
    signal.onabort = null;
  }
}
