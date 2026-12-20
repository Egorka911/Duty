import React, { useEffect, useRef, useState } from "react";
import {
  CalendarPlus,
  ScanLine,
  LibraryBig,
  TriangleAlert,
} from "lucide-react";
import { parseRows, importRows, scanPhoto } from "./scan";
import { lessons, FileLink } from "./Study";
import { formatRuDate, addDaysISO } from "./dates";
import { conflicts } from "./conflicts";

export function Warnings({ m, date, personal = false }) {
  const people = m.members.filter(
    (p) => (!personal && m.isUserAdmin) || String(p.id) === m.actor.memberId,
  );
  const list = conflicts(
    m.schedules[date],
    date,
    people,
    m.hub.rules,
    m.schedules[addDaysISO(date, -1)],
  );
  if (!list.length) return null;
  return (
    <details className="suite glass caution">
      <summary>
        <TriangleAlert />
        Проверьте пересечения · {list.length}
      </summary>
      {list.map((msg, i) => (
        <p key={i}>{msg}</p>
      ))}
    </details>
  );
}

export function Library({ m }) {
  const groups = new Map();
  for (const date of Object.keys(m.schedules).sort().reverse())
    for (const l of lessons(m.schedules[date])) {
      if (l.cancelled || !(l.file || l.homework || l.notes)) continue;
      if (!groups.has(l.title)) groups.set(l.title, []);
      groups.get(l.title).push({ l, date });
    }
  return (
    <details className="glass suite">
      <summary>
        <LibraryBig />
        Учебные материалы · {groups.size}
      </summary>
      {!groups.size && (
        <p>
          В занятиях можно сохранить конспект, домашнее задание, фотографию или
          PDF.
        </p>
      )}
      {Array.from(groups, ([subject, list]) => (
        <details key={subject}>
          <summary>
            {subject} · {list.length}
          </summary>
          {list.map(({ date, l }) => (
            <article key={date + l.id}>
              <button onClick={() => m.setPlanDate(date)}>
                {formatRuDate(date)} · {l.start}
              </button>
              {l.notes && <p>{l.notes}</p>}
              {l.homework && <p>ДЗ · {l.homework}</p>}
              <FileLink file={l.file} />
            </article>
          ))}
        </details>
      ))}
    </details>
  );
}
export function Scan({ m }) {
  const [text, setText] = useState(""),
    [rows, edit] = useState([]),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const ref = useRef(null);
  useEffect(() => () => ref.current?.abort(), []);
  function draft(raw) {
    const list = parseRows(raw, m.planDate);
    edit(list);
    fail(
      list.length
        ? ""
        : "Не вижу строк со временем. Поправьте текст или выберите другое фото.",
    );
  }
  async function scan(e) {
    const f = e.target.files[0];
    if (!f) return;
    e.target.value = "";
    const c = (ref.current = new AbortController());
    wait(true);
    fail("");
    try {
      let raw;
      if (/\.(xlsx|pdf)$/i.test(f.name)) {
        if (!window.readDutyFile)
          await new Promise((ok, no) => {
            const script = document.createElement("script");
            script.src = "./formats-41.js";
            script.onload = ok;
            script.onerror = no;
            document.head.appendChild(script);
          });
        raw = await window.readDutyFile(f, scanPhoto, c.signal);
      } else raw = await scanPhoto(f, c.signal);
      if (!c.signal.aborted) {
        setText(raw);
        draft(raw);
      }
    } catch {
      fail(
        "Не удалось прочитать файл. Проверьте формат, размер до 12 МБ и лимит PDF в 7 страниц.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <details className="glass suite">
      <summary>
        <ScanLine />
        Расписание по фото
      </summary>
      <p>
        Фото, PDF или Excel (.xlsx) обрабатываются на устройстве. Для недели
        укажите день недели или дату ДД.ММ.ГГГГ над занятиями. В таблице на
        первом листе укажите время начала и конца, предмет, преподавателя и
        аудиторию.
      </p>
      <label>
        Фото расписания, PDF или Excel
        <input
          type="file"
          accept="image/*,.pdf,.xlsx"
          disabled={busy}
          onChange={scan}
        />
      </label>
      {busy ? (
        <button onClick={() => ref.current.abort()}>Распознаю… Отменить</button>
      ) : (
        <>
          <label>
            Текст расписания
            <textarea
              value={text}
              placeholder="08:30–10:00 География | Иванов И. И. | Ауд. 305"
              onChange={(e) => {
                setText(e.target.value);
                edit([]);
                fail("");
              }}
            />
          </label>
          <button disabled={!text.trim()} onClick={() => draft(text)}>
            Разобрать строки
          </button>
          {rows.length > 0 && (
            <LessonBatch
              m={m}
              rows={rows}
              edit={edit}
              finish={() => {
                edit([]);
                setText("");
              }}
            />
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

function blankLesson(date) {
  return {
    date,
    item: {
      id: crypto.randomUUID(),
      kind: "lesson",
      start: "",
      end: "",
      title: "",
      teacher: "",
      place: "",
    },
  };
}

export function ManualSchedule({ m }) {
  const [rows, edit] = useState([]);
  const details = useRef(null);
  return (
    <details
      className="glass suite manualSchedule"
      ref={details}
      onToggle={(e) => {
        if (e.currentTarget.open && !rows.length)
          edit([blankLesson(m.planDate)]);
        if (!e.currentTarget.open && rows.length === 1) {
          const form = e.currentTarget.querySelector("form");
          if (
            form &&
            Array.from(form.querySelectorAll("input")).every(
              (i) => i.value === i.defaultValue,
            )
          )
            edit([]);
        }
      }}
    >
      <summary>
        <CalendarPlus />
        Добавить расписание вручную
      </summary>
      {rows.length > 0 && (
        <LessonBatch
          m={m}
          manual
          rows={rows}
          edit={edit}
          finish={() => {
            edit([]);
            details.current.open = false;
          }}
        />
      )}
    </details>
  );
}

function LessonBatch({ m, rows, edit, finish, manual = false }) {
  const [error, fail] = useState("");
  function save(e) {
    e.preventDefault();
    try {
      const values = new FormData(e.currentTarget);
      const ready = rows.map(({ item }, i) => {
        const get = (k) => String(values.get(i + k)).trim();
        return {
          date: get("date"),
          item: {
            ...item,
            title: get("title"),
            teacher: get("teacher"),
            place: get("place"),
            start: get("start"),
            end: get("end"),
          },
        };
      });
      const schedules = importRows(m.schedules, m.members, ready);
      const overlaps = ready.filter(({ date, item: a }, i) =>
        [
          ...(m.schedules[date]?.planner || []),
          ...ready
            .slice(0, i)
            .filter((x) => x.date === date)
            .map((x) => x.item),
        ].some(
          (b) =>
            b.kind === "lesson" &&
            !b.cancelled &&
            a.start < b.end &&
            a.end > b.start,
        ),
      );
      if (
        overlaps.length &&
        !window.confirm(
          "Пересечение занятий · " +
            overlaps
              .map((x) => x.date + " " + x.item.start + " " + x.item.title)
              .join(", ") +
            ". Всё равно добавить?",
        )
      )
        return;
      const dates = ready.map((x) => x.date).sort();
      const range =
        dates[0] === dates.at(-1)
          ? ""
          : " · " + dates[0] + " — " + dates.at(-1);
      if (
        m.commit(
          "Занятия добавлены · " + rows.length + range,
          { schedules },
          true,
        )
      ) {
        m.setPlanDate(ready[0].date);
        finish();
        fail("");
      }
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <form onSubmit={save}>
      {!manual && (
        <p>Сверьте с оригиналом. Строк без интервала времени в списке нет.</p>
      )}
      {rows.map(({ date, item }, i) => (
        <article key={item.id}>
          {!manual &&
            (!item.place ||
              !item.teacher ||
              item.start >= item.end ||
              /\d+$/.test(item.title)) && (
              <mark>Сверьте время, название и аудиторию</mark>
            )}
          <div className="line">
            <b>Занятие {i + 1}</b>
            {(rows.length > 1 || !manual) && (
              <button
                type="button"
                onClick={() => edit(rows.filter((r) => r.item !== item))}
              >
                Убрать
              </button>
            )}
          </div>
          <label>
            Дата
            <input type="date" name={i + "date"} defaultValue={date} required />
          </label>
          <div className="pair">
            {["start", "end"].map((k) => (
              <label key={k}>
                {k === "start" ? "С" : "До"}
                <input
                  name={i + k}
                  type="time"
                  required
                  defaultValue={item[k]}
                />
              </label>
            ))}
          </div>
          {Object.entries({
            title: "Предмет",
            teacher: "Преподаватель",
            place: "Аудитория",
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                required
                maxLength={{ title: 300, teacher: 100, place: 150 }[k]}
                name={i + k}
                defaultValue={item[k]}
              />
            </label>
          ))}
        </article>
      ))}
      {manual && (
        <button
          type="button"
          onClick={(e) => {
            const data = new FormData(e.currentTarget.form);
            const date = String(
              data.get(rows.length - 1 + "date") || m.planDate,
            );
            edit([...rows, blankLesson(date)]);
            fail("");
          }}
        >
          + Ещё занятие
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      <button>
        {manual ? "Сохранить расписание" : "Подтвердить и добавить"} ·{" "}
        {rows.length}
      </button>
    </form>
  );
}
