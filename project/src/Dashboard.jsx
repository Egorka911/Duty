import React, { useEffect, useState, useRef } from "react";
import {
  CalendarClock,
  ClipboardCheck,
  MessagesSquare,
  Settings2,
  ArrowRightLeft,
} from "lucide-react";
import { roles, acknowledged } from "../supabase/functions/_shared/team.mjs";
import { board } from "./planData";
import { lessons, week } from "./Study";
import { formatRuDate, addDaysISO } from "./dates";
import { Offline } from "./Offline";
import { access } from "./Access";
const byId = (m, id) => m.members.find((p) => String(p.id) === id);
const name = (m, id) => byId(m, id)?.fullName || "Администратор";
function posts(m) {
  return (m.hub.posts || [])
    .filter((p) => !p.hidden && (!p.until || p.until >= m.todayISO))
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        Number(b.urgent) - Number(a.urgent) ||
        b.now - a.now,
    );
}
function Feed({ m }) {
  const { memberId: id, role } = m.actor;
  const list = posts(m);
  return (
    <details className="glass suite">
      <summary>
        <MessagesSquare />
        Объявления · {list.filter((x) => !x.reads.includes(id)).length} новых
      </summary>
      {["owner", "deputy", "leader"].includes(role) && (
        <details>
          <summary>Новое объявление</summary>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget,
                f = new FormData(form);
              if (
                await m.act({
                  kind: "post",
                  title: f.get("title"),
                  until: f.get("until"),
                  urgent: f.has("urgent"),
                  pinned: f.has("pin"),
                  options: String(f.get("options"))
                    .split("\n")
                    .map((v) => v.trim())
                    .filter(Boolean),
                })
              )
                form.reset();
            }}
          >
            <textarea
              required
              maxLength={800}
              name="title"
              placeholder="Сообщение для взвода"
            />
            <label>
              Скрыть после
              <input name="until" type="date" min={m.todayISO} />
            </label>
            <label>
              <input type="checkbox" name="pin" /> Закрепить
            </label>
            <label>
              <input type="checkbox" name="urgent" /> Срочно
            </label>
            <textarea
              name="options"
              placeholder="Опрос · от 2 до 8 вариантов, каждый с новой строки"
            />
            <button>Опубликовать</button>
          </form>
        </details>
      )}
      {!list.length && <p>Пока нет объявлений</p>}
      {list.map((p) => (
        <article key={p.id}>
          <small>
            {p.pinned && "Закреплено · "}
            {p.urgent && "Срочно · "}
            {name(m, p.author)} · {new Date(p.now).toLocaleDateString("ru-RU")}
          </small>
          <p>{p.title}</p>
          {p.options.map((o, i) => (
            <button
              key={i}
              aria-pressed={p.votes[id] === i}
              onClick={() => m.act({ kind: "vote", id: p.id, vote: i })}
            >
              {o} · {Object.values(p.votes).filter((v) => v === i).length}
            </button>
          ))}
          {p.options.length > 0 && <small>Открытое голосование</small>}
          {(id || m.isUserAdmin) && (
            <button
              disabled={p.reads.includes(id || "admin")}
              onClick={() => m.act({ kind: "read", id: p.id })}
            >
              Прочитано · {p.reads.length}
            </button>
          )}
          {role !== "cadet" && (
            <details>
              <summary>Кто прочитал</summary>
              {p.reads.map((i) => name(m, i)).join(", ") || "Никто"}
            </details>
          )}
          {(m.isUserAdmin ||
            role === "deputy" ||
            (role === "leader" && id === p.author)) && (
            <>
              <button onClick={() => m.act({ kind: "pin", id: p.id })}>
                {p.pinned ? "Открепить" : "Закрепить"}
              </button>
              <button onClick={() => m.act({ kind: "hide", id: p.id })}>
                Скрыть
              </button>
            </>
          )}
        </article>
      ))}
    </details>
  );
}
function Exchange({ m }) {
  const who = m.actor.memberId;
  const slots = Object.keys(m.schedules)
    .sort()
    .filter((d) => d >= m.todayISO && d <= addDaysISO(m.todayISO, 365))
    .flatMap((date) =>
      (m.schedules[date].slots || [])
        .filter((s) => s.memberId && !s.isPenalty)
        .map((s) => ({ date, ...s })),
    );
  const select = (mine) => (
    <select
      name={mine ? "a" : "b"}
      required
      aria-label={mine ? "Моя смена" : "Смена для обмена"}
    >
      <option value="">{mine ? "Моя смена" : "Встречная смена"}</option>
      {slots.map(
        (s, i) =>
          (String(s.memberId) === who) === mine && (
            <option key={i} value={i}>
              {formatRuDate(s.date)} · {s.title} ·{" "}
              {m.getMember(s.memberId)?.fullName}
            </option>
          ),
      )}
    </select>
  );
  return (
    <details className="suite glass">
      <summary>
        <ArrowRightLeft />
        Обмен дежурствами
      </summary>
      {who && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              a = slots[Number(f.get("a"))],
              b = slots[Number(f.get("b"))];
            m.act({
              kind: "swap",
              date: a.date,
              id: a.id,
              to: b.date,
              other: b.id,
            });
          }}
        >
          {select(true)}
          {select(false)}
          <button>Предложить обмен</button>
        </form>
      )}
      {(m.hub.swaps || [])
        .filter((s) => m.isUserAdmin || [s.from, s.peer].includes(who))
        .map((s) => (
          <article key={s.id}>
            {name(m, s.from)} · {s.date} ↔ {name(m, s.peer)} · {s.to}
            <small>
              {
                {
                  agreed: "Ожидает администратора",
                  pending: "Ожидает согласия",
                  approved: "Одобрено",
                  rejected: "Отклонено",
                }[s.status]
              }
            </small>
            {s.peer === who && s.status === "pending" && (
              <button
                onClick={() =>
                  m.act({ kind: "swapReply", id: s.id, accept: true })
                }
              >
                Согласиться
              </button>
            )}
            {s.status === "agreed" && m.isUserAdmin && (
              <button onClick={() => m.approve(s)}>Проверить обмен</button>
            )}
            {["pending", "agreed"].includes(s.status) &&
              (m.isUserAdmin ||
                who === s.from ||
                (who === s.peer && s.status === "pending")) && (
                <button onClick={() => m.act({ kind: "swapReply", id: s.id })}>
                  Отклонить
                </button>
              )}
          </article>
        ))}
    </details>
  );
}
function Settings({ m, prefs, change }) {
  const toggle = (key) => {
    const next = { ...prefs, [key]: !prefs[key] };
    change(next);
    m.localStorage.dutyDashboard = JSON.stringify(next);
  };
  return (
    <details className="suite compact">
      <summary>
        <Settings2 />
        Настроить
      </summary>
      {DEMO && (
        <label>
          Профиль демо
          <select
            value={m.actor.memberId}
            onChange={(e) => {
              m.pick(e.target.value);
              m.localStorage.dutyPerson = e.target.value;
            }}
          >
            {m.members.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>
        </label>
      )}
      {Object.entries({
        study: "Занятия",
        tasks: "Поручения",
        duty: "Дежурства",
        ...(m.teamEnabled ? { feed: "Объявления" } : {}),
      }).map(([k, label]) => (
        <label key={k}>
          <input
            type="checkbox"
            checked={!prefs[k]}
            onChange={() => toggle(k)}
          />{" "}
          {label}
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          checked={m.oled}
          onChange={() => {
            m.setOled(!m.oled);
            m.localStorage.dutyOled = m.oled ? "0" : "1";
            if (!m.oled) m.setDarkMode(true);
          }}
        />{" "}
        Чёрная тема OLED
      </label>
      {!DEMO && m.teamEnabled && (
        <button
          onClick={async () => {
            try {
              await access("notify", {
                input: { enabled: !m.profile?.notify },
              });
              await m.pullFromCloudNow();
            } catch {
              m.showToast("Не удалось изменить уведомления");
            }
          }}
        >
          {m.profile?.notify ? "Отключить" : "Включить"} уведомления Telegram
        </button>
      )}
      <Offline model={m} />
      {window.DutyNative?.lockEnabled && (
        <button
          onClick={() =>
            window.DutyNative.setLock(!window.DutyNative.lockEnabled())
          }
        >
          Биометрия ·{" "}
          {window.DutyNative.lockEnabled() ? "отключить" : "включить"}
        </button>
      )}
    </details>
  );
}
export function Dashboard({ model: m }) {
  const [clock, tick] = useState(new Date()),
    [prefs, change] = useState(() => {
      try {
        return JSON.parse(m.localStorage.dutyDashboard || "{}");
      } catch {
        return {};
      }
    });
  const id = m.actor.memberId,
    me = byId(m, id),
    today = m.todayISO,
    day = m.schedules[today],
    time = clock.toTimeString().slice(0, 5);
  const study = lessons(day).filter((x) => !x.cancelled),
    next = study.find((x) => x.end > time);
  const left = next
    ? Math.ceil(
        (+new Date(today + "T" + (time < next.start ? next.start : next.end)) -
          +clock) /
          60000,
      )
    : 0;
  const tasks = id ? board(m.schedules, id, "open") : [];
  const duties = id
    ? Object.keys(m.schedules)
        .sort()
        .filter((d) => d >= today && m.jobs(m.schedules[d], id).length)
        .slice(0, 2)
    : [];
  const post = posts(m)[0];
  useEffect(() => {
    const t = setInterval(() => tick(new Date()), 15000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (window.DutyNative?.widget && !m.waiting && !m.offline) {
      const lines = Array.from({ length: 8 }, (_, i) => {
        const d = addDaysISO(today, i),
          s = m.schedules[d];
        return (
          d +
          "|" +
          [
            ...m.jobs(s, id),
            ...lessons(s)
              .filter((x) => !x.cancelled)
              .map((x) => x.start + " " + x.title),
          ]
            .join(" · ")
            .replace(/[\r\n]/g, " ")
            .slice(0, 250)
        );
      });
      window.DutyNative.widget(lines.join("\n"));
    }
  }, [today, id, m.schedules, m.waiting, m.offline]);
  const timer = useRef(null);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  return (
    <>
      <section className="suite glass overview">
        <div className="line">
          <strong>
            {clock.getHours() < 6
              ? "Доброй ночи"
              : clock.getHours() < 12
                ? "Доброе утро"
                : clock.getHours() < 18
                  ? "Добрый день"
                  : "Добрый вечер"}
            {me ? ", " + me.fullName : ""}
          </strong>
          <span>{roles[m.actor.role]}</span>
        </div>
        <small>
          {formatRuDate(today)} ·{" "}
          {me
            ? me.squad + " отд."
            : m.teamEnabled
              ? "Для персонализации нужна привязка"
              : "Выбери себя в «Мои дежурства»"}
        </small>
        <div className="seven">
          {week(today).map((d, i) => (
            <button
              key={d}
              aria-label={"План · " + d}
              aria-pressed={d === today}
              onClick={() => m.openPlanner(d)}
            >
              {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][i]}
              <b>{Number(d.slice(8))}</b>
              <i
                className={
                  m.jobs(m.schedules[d], id).length
                    ? "busyDay"
                    : lessons(m.schedules[d]).length
                      ? "studyDay"
                      : ""
                }
              />
            </button>
          ))}
        </div>
        {!prefs.study && (
          <button className="quickRow" onClick={() => m.openPlanner(today)}>
            <CalendarClock />
            <span>
              {next ? next.start + " · " + next.title : "План на сегодня"}
              <small>
                {next
                  ? next.place +
                    " · " +
                    (time < next.start ? "До начала" : "До конца") +
                    " " +
                    Math.floor(left / 60) +
                    " ч " +
                    (left % 60) +
                    " мин"
                  : "Занятий впереди нет"}
              </small>
            </span>
          </button>
        )}
        {!prefs.study && study.length > 0 && (
          <details>
            <summary>Все занятия · {study.length}</summary>
            {study.map((l) => (
              <p key={l.id}>
                {l.start} – {l.end} · {l.title} · {l.place}
              </p>
            ))}
          </details>
        )}
        {!prefs.duty &&
          duties.map((duty) => (
            <article key={duty}>
              <b>
                {formatRuDate(duty)} ·{" "}
                {m.jobs(m.schedules[duty], id).join(", ")}
              </b>
              {m.teamEnabled &&
                [
                  ...m.schedules[duty].slots
                    .filter((s) => String(s.memberId) === id)
                    .map((s) => s.id),
                  ...(m.schedules[duty].batteryDutyIds?.map(String).includes(id)
                    ? ["battery"]
                    : []),
                ].map((slot) => (
                  <button
                    key={slot}
                    disabled={acknowledged(m.hub.acks, duty, slot, id)}
                    onClick={() => m.act({ kind: "ack", date: duty, id: slot })}
                  >
                    {acknowledged(m.hub.acks, duty, slot, id)
                      ? "Ознакомлен"
                      : "Подтвердить ознакомление"}
                  </button>
                ))}
            </article>
          ))}
        {!prefs.tasks && tasks.length > 0 && (
          <article>
            <strong>Мои поручения · {tasks.length}</strong>
            {tasks.slice(0, 3).map(({ date, item }) => (
              <button
                className="quickRow"
                key={date + item.id}
                onClick={() => m.openPlanner(date)}
              >
                <ClipboardCheck />
                <span>
                  {item.title}
                  <small className={date < today ? "pastDue" : ""}>
                    {date < today ? "Просрочено · " : "До "}
                    {formatRuDate(date)}
                  </small>
                </span>
              </button>
            ))}
          </article>
        )}
        {m.teamEnabled && !prefs.feed && post && (
          <p className={post.urgent ? "pastDue" : ""}>
            {post.urgent ? "Срочно · " : ""}
            {post.title}
          </p>
        )}
        <div className="line">
          <button
            onPointerDown={() => {
              cancel();
              timer.current = setTimeout(() => {
                timer.current = -1;
                m.openPlanner(m.tomorrowISO);
              }, 600);
            }}
            onPointerCancel={cancel}
            onPointerLeave={cancel}
            onPointerUp={cancel}
            onClick={() => {
              if (timer.current !== -1) m.openPlanner(today);
            }}
            title="Удерживайте для перехода к завтрашнему плану"
          >
            План дня
          </button>
        </div>
        <Settings m={m} prefs={prefs} change={change} />
      </section>
      {m.teamEnabled && !prefs.feed && <Feed m={m} />}
      {m.teamEnabled && (id || m.isUserAdmin) && <Exchange m={m} />}
    </>
  );
}
