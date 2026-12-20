import React, { useState } from "react";
import { createPortal } from "react-dom";
import { board, entries } from "./planData";
import { monday, lessons } from "./Study";
import { special, countDay } from "./distribution";
import { addDaysISO, inAbsence, formatRuDate } from "./dates";
import { acknowledged } from "../supabase/functions/_shared/team.mjs";
import { MemberCalendar } from "./MemberCalendar";
import { access } from "./Access";
export function RuleOptions({ model: m }) {
  const r = m.hub.rules || {};
  const [holidays, set] = useState(r.holidays || []);
  const titles = [...new Set(["Наряд по батарее", ...m.allWorkloadTitles])];
  return (
    <details className="suite glass">
      <summary>Отдых, отделения и праздники</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const squads = Object.fromEntries(
            titles.map((t, i) => [t, f.get("s" + i)]),
          );
          const hours = {};
          for (const [i, t] of titles.entries()) {
            const start = String(f.get("start" + i)),
              end = String(f.get("end" + i));
            if (!start && !end) continue;
            if (!start || !end) return m.showToast("Проверьте время · " + t);
            hours[t] = { start, end };
          }
          const rules = {
            ...r,
            hours,
            holidays,
            squads,
            rest: Number(f.get("rest")),
            repeat: Number(f.get("repeat")),
            balanceSpecial: f.has("special"),
          };
          m.commit("Правила сохранены", { hub: { ...m.hub, rules } });
        }}
      >
        <label>
          Минимум полных суток отдыха
          <input
            name="rest"
            type="number"
            min="0"
            max="14"
            defaultValue={r.rest || 0}
          />
        </label>
        <label>
          Не повторять задачу, дней
          <input
            name="repeat"
            type="number"
            min="0"
            max="30"
            defaultValue={r.repeat || 0}
          />
        </label>
        <label>
          <input
            type="checkbox"
            name="special"
            defaultChecked={r.balanceSpecial}
          />{" "}
          Балансировать выходные и праздники отдельно
        </label>
        <label>
          Добавить праздник
          <input
            type="date"
            onChange={(e) => {
              const d = e.target.value;
              if (d && !holidays.includes(d)) set([...holidays, d].sort());
            }}
          />
        </label>
        {holidays.map((d) => (
          <button
            type="button"
            key={d}
            onClick={() => set(holidays.filter((v) => v !== d))}
          >
            {d} ×
          </button>
        ))}
        <small>
          Часы смены можно оставить пустыми. Если окончание не позже начала,
          смена заканчивается на следующий день.
        </small>
        {titles.map((t, i) => (
          <fieldset key={t}>
            <label>
              {t}
              <select name={"s" + i} defaultValue={r.squads?.[t] || ""}>
                <option value="">Любое отделение</option>
                {[...new Set(m.members.map((p) => p.squad))].map((s) => (
                  <option key={s} value={s}>
                    {s} отделение
                  </option>
                ))}
              </select>
            </label>
            <div className="pair">
              <label>
                Заступление
                <input
                  type="time"
                  name={"start" + i}
                  defaultValue={r.hours?.[t]?.start}
                />
              </label>
              <label>
                Окончание
                <input
                  type="time"
                  name={"end" + i}
                  defaultValue={r.hours?.[t]?.end}
                />
              </label>
            </div>
          </fieldset>
        ))}
        <button>Сохранить правила</button>
      </form>
    </details>
  );
}
export function Team({ model: m }) {
  const [id, pick] = useState("");
  const status = (v) =>
    inAbsence(v, m.todayISO)
      ? "Отсутствуют"
      : m.STATUS_INFO[v.status]?.label || "Другие";
  return (
    <details className="suite glass">
      <summary>Личный состав · {m.members.length}</summary>
      <div className="line">
        {[...new Set(m.members.map(status))].map((x) => (
          <span key={x}>
            {x} · {m.members.filter((v) => status(v) === x).length}
          </span>
        ))}
      </div>
      <select
        aria-label="Карточка курсанта"
        value={id}
        onChange={(e) => pick(e.target.value)}
      >
        <option value="">Карточка курсанта</option>
        {m.members.map((v) => (
          <option key={v.id} value={v.id}>
            {v.fullName}
          </option>
        ))}
      </select>
      <MemberCard model={m} id={id} />
    </details>
  );
}
export function MemberCard({ model: m, id, initialDate = m.todayISO }) {
  const p = m.members.find((v) => String(v.id) === id);
  const days = Object.keys(m.schedules).sort();
  const status = (v) =>
    inAbsence(v, m.todayISO)
      ? "Отсутствуют"
      : m.STATUS_INFO[v.status]?.label || "Другие";
  const tasks = board(m.schedules, id, "");
  const duty = days.filter((d) => m.jobs(m.schedules[d], id).length);
  return (
    <>
      {p && (
        <article key={id}>
          <b>
            {p.fullName} · {p.squad} отд.
          </b>
          <small>
            {status(p)} · Выполнено поручений{" "}
            {tasks.filter((t) => t.item["done"]).length} из {tasks.length}
          </small>
          <MemberCalendar model={m} id={id} initialDate={initialDate} />
          {(p.absences || []).map((a, i) => (
            <p key={i}>
              {a.from} — {a.to}
            </p>
          ))}
          {["Ближайшие назначения", "История дежурств"].map((x, i) => (
            <details key={x}>
              <summary>{x}</summary>
              {(i
                ? duty.filter((d) => d < m.todayISO).reverse()
                : duty.filter((d) => d >= m.todayISO)
              ).map((d) => (
                <p key={d}>
                  {d} · {m.jobs(m.schedules[d], id).join(", ")}
                  {m.isUserAdmin &&
                    m.teamEnabled &&
                    [
                      ...m.schedules[d].slots
                        .filter((s) => s.memberId === p.id)
                        .map((s) => s.id),
                      ...(m.schedules[d].batteryDutyIds?.includes(p.id)
                        ? ["battery"]
                        : []),
                    ].map((k) =>
                      acknowledged(m.hub.acks, d, k, id)
                        ? " · Ознакомлен"
                        : " · Нет подтверждения",
                    )}
                </p>
              ))}
            </details>
          ))}
          {m.isUserAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                m.commit("Ограничения обновлены", {
                  members: m.members.map((v) =>
                    v === p
                      ? {
                          ...p,
                          rest: Number(f.get("rest")),
                          excluded: f.getAll("excluded"),
                        }
                      : v,
                  ),
                });
              }}
            >
              <label>
                Минимальный отдых, суток
                <input
                  type="number"
                  name="rest"
                  min="0"
                  max="14"
                  defaultValue={p.rest || 0}
                />
              </label>
              <strong>Исключить из назначений</strong>
              {[...new Set(["Наряд по батарее", ...m.allWorkloadTitles])].map(
                (t) => (
                  <label key={t}>
                    <input
                      type="checkbox"
                      name="excluded"
                      value={t}
                      defaultChecked={p.excluded?.includes(t)}
                    />{" "}
                    {t}
                  </label>
                ),
              )}
              <button>Сохранить ограничения</button>
            </form>
          )}
        </article>
      )}
    </>
  );
}
function excel(rows) {
  const esc = (s) =>
    String(s)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Duty"><Table>' +
    rows
      .map(
        (r) =>
          "<Row>" +
          r
            .map(
              (x) =>
                '<Cell><Data ss:Type="' +
                (typeof x === "number" ? "Number" : "String") +
                '">' +
                esc(x) +
                "</Data></Cell>",
            )
            .join("") +
          "</Row>",
      )
      .join("") +
    "</Table></Worksheet></Workbook>";
  const a = document.createElement("a");
  a.download = "Duty.xml";
  if (window.DutyNative?.download)
    return window.DutyNative.download(
      a.download,
      "data:application/xml;base64," + btoa(unescape(encodeURIComponent(xml))),
    );
  a.href = URL.createObjectURL(
    new Blob([xml], { type: "application/vnd.ms-excel" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function Reports({ model: m }) {
  const [month, choose] = useState(false),
    [offset, move] = useState(0);
  const date = new Date(m.todayISO + "T12:00");
  const first = month
    ? new Date(date.getFullYear(), date.getMonth() + offset, 1)
    : null;
  const start = month
    ? first.getFullYear() +
      "-" +
      String(first.getMonth() + 1).padStart(2, "0") +
      "-01"
    : addDaysISO(monday(m.todayISO), offset * 7);
  const dates = Array.from(
    {
      length: month
        ? new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
        : 7,
    },
    (_, i) => addDaysISO(start, i),
  );
  const data = m.members.map((p) => {
    const count = (type = "") =>
      dates.reduce(
        (n, d) =>
          n +
          (!type || special(d, m.hub.rules) === type
            ? countDay(m.schedules[d], p.id)
            : 0),
        0,
      );
    const tasks = board(m.schedules, String(p.id), "").filter((t) =>
      dates.includes(t.date),
    );
    const max = m.maxShiftsPerWeek || 0;
    const over = dates.some((d) => {
      const w = monday(d);
      return (
        max &&
        Array.from({ length: 7 }, (_, i) =>
          countDay(m.schedules[addDaysISO(w, i)], p.id),
        ).reduce((a, b) => a + b) > max
      );
    });
    return [
      p.fullName,
      p.squad,
      count(),
      count("weekend"),
      count("holiday"),
      tasks.filter((t) => t.item["done"]).length,
      tasks.length,
      over ? "Выше лимита" : "",
    ];
  });
  const high = Math.max(1, ...data.map((r) => r[2]));
  const schedule = dates.map((d) => {
    const day = m.schedules[d];
    return [
      d,
      (day?.batteryDutyIds || []).map((id) => m.getName(id)).join(", "),
      (day?.slots || [])
        .map((s) => s.title + " — " + m.getName(s.memberId))
        .join("; "),
      lessons(day)
        .map(
          (l) =>
            (l.cancelled ? "Отменено · " : "") +
            l.start +
            "–" +
            l.end +
            " " +
            l.title +
            " · " +
            l.teacher +
            " · " +
            l.place,
        )
        .join("; "),
    ];
  });
  const tables = [
    [["Дата", "Наряд", "Дежурства", "Занятия"], ...schedule],
    [
      [
        "ФИО",
        "Отд.",
        "Смены",
        "Вых.",
        "Празд.",
        "Готово",
        "Всего задач",
        "Лимит",
      ],
      ...data,
    ],
  ];
  return (
    <details className="suite glass">
      <summary>Отчёты и печать</summary>
      <div className="line">
        {["Неделя", "Месяц"].map((x, i) => (
          <button
            key={x}
            aria-pressed={month === !!i}
            onClick={() => {
              choose(!!i);
              move(0);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="line">
        <button onClick={() => move(offset - 1)}>←</button>
        {formatRuDate(start)} — {formatRuDate(dates.at(-1))}
        <button onClick={() => move(offset + 1)}>→</button>
      </div>
      {data.map((r, i) => (
        <article key={i}>
          <div className="line">
            <b>{r[0]}</b>
            {r[2]} смен
          </div>
          <div className="barDuty">
            <i style={{ width: (100 * r[2]) / high + "%" }} />
          </div>
          <small>
            Выходные · {r[3]}　Праздники · {r[4]}　Поручения · {r[5]}/{r[6]}
          </small>
          {r[7] && <strong className="pastDue">{r[7]}</strong>}
        </article>
      ))}
      {[...new Set(data.map((r) => r[1]))].map((s) => (
        <p key={s}>
          {s} отд. ·{" "}
          {data.filter((r) => r[1] === s).reduce((a, r) => a + r[2], 0)} смен
        </p>
      ))}
      <button onClick={() => excel(tables.flat())}>Excel XML</button>
      <button
        onClick={() =>
          window.DutyNative?.printReport
            ? window.DutyNative.printReport()
            : window.print()
        }
      >
        Печать А4 / PDF
      </button>
      {createPortal(
        <section id="dutyPrint">
          <h1>
            Duty · {start} — {dates.at(-1)}
          </h1>
          {tables.map((table, t) => (
            <table key={t}>
              <tbody>
                {table.map((row, i) => (
                  <tr key={i}>
                    {row.map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </section>,
        document.body,
      )}
    </details>
  );
}
export function History({ model: m }) {
  const [snapshot, select] = useState(null),
    [date, set] = useState(""),
    [cloud, load] = useState([]);
  if (!m.isUserAdmin) return null;
  async function fetchHistory(id = null) {
    try {
      const rows = await access("history", { input: { id } });
      if (id) {
        select(rows[0].snapshot);
        set("");
      } else load(rows);
    } catch {
      m.showToast("История недоступна");
    }
  }
  const day = snapshot?.schedules?.[date];
  return (
    <details className="suite glass">
      <summary>История и возврат записей</summary>
      {!DEMO && m.teamEnabled && (
        <button onClick={() => fetchHistory()}>
          Загрузить историю сервера
        </button>
      )}
      <div className="scrollDuty">
        {cloud.map((r) => (
          <button key={r.id} onClick={() => fetchHistory(r.id)}>
            {new Date(r.created_at).toLocaleString("ru-RU")} ·{" "}
            {r.daily ? "Ежедневная копия" : r.summary}
            {r.author && " · " + r.author}
          </button>
        ))}
        {m.backups.map((b) => (
          <button
            key={b.id}
            onClick={() => {
              select(b);
              set("");
            }}
          >
            {b.time} · {b.label}
          </button>
        ))}
      </div>
      {!m.backups.length && !cloud.length && <p>Пока нет доступных копий</p>}
      {snapshot && (
        <>
          <select
            aria-label="Дата из копии"
            value={date}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">Выберите день</option>
            {Object.keys(snapshot.schedules)
              .sort()
              .map((d) => (
                <option key={d}>{d}</option>
              ))}
          </select>
          {day && (
            <>
              <button
                onClick={() =>
                  m.restoreRecord(snapshot.schedules, date, "slots")
                }
              >
                Вернуть дежурства
              </button>
              {entries(day).map((e) => (
                <button
                  key={e.id}
                  onClick={() =>
                    m.restoreRecord(snapshot.schedules, date, e.id)
                  }
                >
                  Вернуть · {e.title}
                </button>
              ))}
            </>
          )}
        </>
      )}
      <details>
        <summary>История замен</summary>
        {m.logs
          .filter((l) => l.type === "ASSIGNMENT")
          .map((l) => (
            <p key={l.id}>
              {l.time} · {l.action} {l.details}
            </p>
          ))}
      </details>
    </details>
  );
}
