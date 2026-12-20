import React, { useEffect, useState, useMemo } from "react";
import { distribution, countDay } from "./distribution";
import { formatRuDate, addDaysISO } from "./dates";
import { access } from "./Access";
import { storage } from "./storage";
import { currentTelegramId } from "./connection";

export function Activity({ m }) {
  const [editors, set] = useState([]);
  const [change, notify] = useState([]);
  useEffect(() => {
    if (!m.loaded || m.pendingSync || m.offline) return;
    const key = "seen41." + currentTelegramId;
    if (!m.isUserAdmin) {
      const k = key + ".days." + String(m.actor.memberId || "viewer");
      let old = {};
      try {
        old = JSON.parse(storage.getItem(k) || "{}") || {};
      } catch {}
      const fresh = {},
        diff = [];
      for (let i = 0; i < 30; i++) {
        const d = addDaysISO(m.todayISO, i);
        const day = m.schedules[d];
        const data = JSON.stringify(
          [day?.slots, day?.batteryDutyIds, day?.note, day?.planner],
          (k, v) => (["thread", "proof", "file"].includes(k) ? undefined : v),
        );
        let h = 0;
        for (let j = 0; j < data.length; j++)
          h = (Math.imul(31, h) + data.charCodeAt(j)) | 0;
        fresh[d] = h;
        if (old[d] != null && old[d] !== h)
          diff.push({
            id: d,
            time: formatRuDate(d),
            action: "Обновлён план дня",
          });
      }
      if (diff.length) notify(diff);
      storage.setItem(k, JSON.stringify(fresh));
      return;
    }
    const last = storage.getItem(key);
    const logs = m.logs || [];
    if (!logs[0]?.id) return;
    if (last && logs[0].id !== last) {
      const end = logs.findIndex((x) => x.id === last);
      notify(logs.slice(0, end < 0 ? 5 : Math.min(end, 5)));
    }
    storage.setItem(key, logs[0].id);
  }, [m.loaded, m.logs, m.schedules, m.isUserAdmin, m.pendingSync, m.offline]);
  useEffect(() => {
    if (!m.isUserAdmin || DEMO || !m.teamEnabled) return;
    let active = true;
    async function load() {
      if (document.hidden) return;
      try {
        const rows = await access("presence");
        if (active && Array.isArray(rows)) set(rows);
      } catch {
        if (active) set([]);
      }
    }
    load();
    const t = setInterval(load, 40000);
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", load);
    };
  }, [m.isUserAdmin, m.teamEnabled]);
  return (
    <>
      {m.isUserAdmin && editors.length > 0 && (
        <details className="active41">
          <summary>Редакторы онлайн · {editors.length}</summary>За последние 90
          секунд · {editors.map((x) => x.display_name || "Редактор").join(", ")}
        </details>
      )}
      {change.length > 0 && (
        <details className="suite glass updates41">
          <summary>Последние изменения · {change.length}</summary>
          {change.map((x) => (
            <p key={x.id}>
              {x.action} · {x.time}
              {/^\d{4}-\d{2}-\d{2}$/.test(x.id) && (
                <button onClick={() => m.openPlanner(x.id)}>Открыть</button>
              )}
            </p>
          ))}
          <button onClick={() => notify([])}>Прочитано</button>
        </details>
      )}
    </>
  );
}
export function Tools({ tabs, order, reorder, compact, toggle }) {
  return (
    <details className="suite glass">
      <summary>Экран и навигация</summary>
      <label>
        <input
          type="checkbox"
          checked={compact}
          onChange={() => toggle(!compact)}
        />{" "}
        Компактный режим
      </label>
      <p>Порядок вкладок на этом устройстве</p>
      {order.map((id, i) => (
        <div className="order41" key={id}>
          {tabs.find(([k]) => k === id)[1]}
          <button
            disabled={!i}
            onClick={() => {
              const copy = order.slice();
              copy.splice(i, 1);
              copy.splice(i - 1, 0, id);
              reorder(copy);
            }}
          >
            Выше ↑
          </button>
        </div>
      ))}
      <button onClick={() => reorder(tabs.map((t) => t[0]))}>
        Исходный порядок
      </button>
    </details>
  );
}
export function Outlook({ m }) {
  const [open, show] = useState(false),
    [person, pick] = useState("");
  const dates = Array.from({ length: 30 }, (_, i) => addDaysISO(m.todayISO, i));
  const forecast = useMemo(
    () =>
      open
        ? distribution(m.maxShiftsPerWeek, m.hub.rules).runScheduleGenerator(
            m.schedules,
            true,
            m.todayISO,
            30,
            m.members,
            m.taskTemplates,
          ).updatedSchedules
        : null,
    [
      open,
      m.schedules,
      m.todayISO,
      m.members,
      m.hub.rules,
      m.taskTemplates,
      m.maxShiftsPerWeek,
    ],
  );
  const rows = forecast
    ? m.members
        .filter((x) => x.status === "ACTIVE")
        .map((x) => ({
          x,
          n: dates.reduce((s, d) => s + countDay(forecast[d], x.id), 0),
        }))
        .sort((a, b) => b.n - a.n)
    : [];
  const current = rows.find((r) => r.x.id === person) || rows[0];
  return (
    <details
      className="suite glass outlook"
      onToggle={(e) => show(e.currentTarget.open)}
    >
      <summary>Прогноз нагрузки · 30 дней</summary>
      {m.isUserAdmin && (
        <button onClick={m.replaceAbsent}>
          Подобрать замены отсутствующим
        </button>
      )}
      {current && (
        <>
          <p>
            Свободные места заполнены для расчёта. График не изменён. Выбери
            человека и нажми на дату, чтобы открыть план.
          </p>
          <select
            aria-label="Прогноз по человеку"
            value={current.x.id}
            onChange={(e) =>
              pick(rows.find((r) => String(r.x.id) === e.target.value)?.x.id)
            }
          >
            {rows.map(({ x, n }) => (
              <option key={x.id} value={x.id}>
                {x.fullName} · {n}
              </option>
            ))}
          </select>
          <div className="heat41">
            {dates.map((d) => {
              const assigned = countDay(m.schedules[d], current.x.id),
                n = countDay(forecast[d], current.x.id);
              return (
                <button
                  key={d}
                  data-level={assigned ? 2 : n ? 1 : 0}
                  aria-label={
                    formatRuDate(d) +
                    " · " +
                    (assigned ? "назначено" : n ? "прогноз" : "свободно")
                  }
                  onClick={() => m.openPlanner(d)}
                >
                  {d.slice(-2)}
                </button>
              );
            })}
          </div>
          <small>
            Синий — назначено · голубой — прогноз · серый — свободно
          </small>
          {rows.map(({ x, n }) => (
            <button className="bar41" key={x.id} onClick={() => pick(x.id)}>
              {x.fullName}
              <meter min="0" max={rows[0].n || 1} value={n} />
              {n}
            </button>
          ))}
        </>
      )}
    </details>
  );
}
