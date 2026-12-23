import { AlpineIcon, Emblem } from "./AlpineIcons";
import panorama from "./alpine";
const slotKey = (date, id) => JSON.stringify([date, id]);
import { Sky } from "./Sky";
import { Cabinet } from "./Cabinet";
import { Warnings } from "./Learning";
import {
  shifts,
  classes,
  overnight,
} from "../supabase/functions/_shared/day.mjs";
import React, { useEffect, useState, useRef } from "react";
import {
  GraduationCap,
  ShieldCheck,
  ChevronRight,
  MapPin,
  Clock3,
  ClipboardCheck,
  MessagesSquare,
  Settings2,
  ArrowRightLeft,
} from "lucide-react";
import { commands, acknowledged } from "../supabase/functions/_shared/team.mjs";
import { board } from "./planData";
import { week } from "./Study";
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
function Feed({ m, alpine }) {
  const { memberId: id, role } = m.actor;
  const list = posts(m);
  const urgent = list.find((x) => x.urgent && !x.reads.includes(id || "admin"));
  return (
    <details className="glass suite">
      <summary>
        {alpine ? <AlpineIcon name="chat" /> : <MessagesSquare />}
        Объявления ·{" "}
        {list.filter((x) => !x.reads.includes(id || "admin")).length} новых
        {urgent && (
          <strong className="urgentTitle">Срочно · {urgent.title}</strong>
        )}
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
              disabled={!id && !m.isUserAdmin}
              aria-pressed={p.votes[id || "admin"] === i}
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
              Прочитано · {p.readCount ?? p.reads.length}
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
function Exchange({ m, alpine }) {
  const who = m.actor.memberId;
  const manager = (s) => commands(m.actor.role, byId(m, who), m.members, s);
  const shiftTitle = (d, key) =>
    m.schedules[d]?.slots?.find((x) => x.id === key)?.title || "Смена удалена";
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
            <option key={slotKey(s.date, s.id)} value={slotKey(s.date, s.id)}>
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
        {alpine ? <AlpineIcon name="swap" /> : <ArrowRightLeft />}
        Обмен дежурствами
      </summary>
      {who && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              a = slots.find((s) => slotKey(s.date, s.id) === f.get("a")),
              b = slots.find((s) => slotKey(s.date, s.id) === f.get("b"));
            if (!a || !b) return m.showToast("Выберите смены заново");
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
        .filter((s) => manager(s) || [s.from, s.peer].includes(who))
        .map((s) => (
          <article key={s.id}>
            {name(m, s.from)} · {s.date} · {shiftTitle(s.date, s.slot)} ↔{" "}
            {name(m, s.peer)} · {s.to} · {shiftTitle(s.to, s.other)}
            <small>
              {
                {
                  agreed: "Ожидает командира",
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
            {s.status === "agreed" && !m.isUserAdmin && manager(s) && (
              <button
                onClick={() => {
                  if (confirm("Утвердить обмен " + s.date + " ↔ " + s.to + "?"))
                    m.act({ kind: "approveSwap", id: s.id });
                }}
              >
                Утвердить обмен
              </button>
            )}
            {["pending", "agreed"].includes(s.status) &&
              (manager(s) ||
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
function Settings({ m, prefs, change, alpine, chooseLook }) {
  const toggle = (key) => {
    const next = { ...prefs, [key]: !prefs[key] };
    change(next);
    m.localStorage.dutyDashboard = JSON.stringify(next);
  };
  return (
    <details className="suite compact prefs">
      <summary>
        {alpine ? <AlpineIcon name="TASKS" /> : <Settings2 />}
        Настроить
      </summary>
      <div className="lookPicker" role="group" aria-label="Оформление">
        <button aria-pressed={alpine} onClick={() => chooseLook(true)}>Высота</button>
        <button aria-pressed={!alpine} onClick={() => chooseLook(false)}>Классика</button>
      </div>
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
      <div className="palettes">
        {["Arctic", "Midnight", "Tactical", "AMOLED"].map((t) => (
          <button
            key={t}
            data-palette={t}
            aria-pressed={t === m.theme}
            onClick={() => m.setTheme(t)}
          >
            <i />
            {t}
          </button>
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={m.oled}
          onChange={() => m.setTheme(m.oled ? "Midnight" : "AMOLED")}
        />{" "}
        Чёрная тема OLED
      </label>
      <label>
        Первым на экране
        <select
          value={prefs.first || "study"}
          onChange={(e) => {
            const next = { ...prefs, first: e.target.value };
            change(next);
            m.localStorage.dutyDashboard = JSON.stringify(next);
          }}
        >
          <option value="study">Занятия</option>
          <option value="duty">Наряд</option>
          <option value="tasks">Поручения</option>
        </select>
      </label>
      {!DEMO && m.teamEnabled && m.actor.memberId && (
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
const StaticSky = React.memo(Sky),
  ProfilePanel = React.memo(Cabinet),
  Bulletins = React.memo(Feed),
  Exchanges = React.memo(Exchange);
function TimeRail({ start, end, overnight = false }) {
  return (
    <span className="timeRail">
      <b>{start}</b>
      <span>{end}{overnight && " +1"}</span>
    </span>
  );
}

export function Dashboard({ model: m, alpine, chooseLook }) {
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
  const study = classes(day);
  const dates = Object.keys(m.schedules)
    .filter((d) => d >= today)
    .sort();
  const upcoming = dates.flatMap((date) =>
    classes(m.schedules[date])
      .filter((x) => date > today || x.end > time)
      .map((x) => ({ ...x, date })),
  );
  const next = upcoming[0];
  const left = Math.max(
    0,
    next
      ? Math.ceil((+new Date(next.date + "T" + next.start) - +clock) / 60000)
      : 0,
  );
  const tasks = id ? board(m.schedules, id, "open") : [];
  const duties = [addDaysISO(today, -1), ...dates]
    .flatMap((date) =>
      shifts(m.schedules[date], id, m.hub.rules).map((s) => ({ ...s, date })),
    )
    .filter((s) =>
      s.date < today
        ? overnight(s) && s.end > time
        : s.date > today ||
          overnight(s) ||
          !s.end ||
          s.end > time ||
          (m.teamEnabled && !acknowledged(m.hub.acks, today, s.id, id)),
    )
    .slice(0, 2);

  const countdown = (mins) =>
    mins >= 1440
      ? Math.floor(mins / 1440) +
        " дн. " +
        Math.floor((mins % 1440) / 60) +
        " ч"
      : (mins >= 60 ? Math.floor(mins / 60) + " ч " : "") +
        (mins % 60) +
        " мин";
  useEffect(() => {
    const t = setInterval(() => tick(new Date()), 10000);
    return () => clearInterval(t);
  }, []);
  const timer = useRef(null);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  return (
    <>
      <section className="suite glass overview">
        {alpine ? <img className="alpineScene" alt="" src={panorama} /> : <StaticSky />}
        <div className="dayTitle">
          <div>
            <h2>Мой день</h2>
            <p>
              {clock.toLocaleDateString("ru-RU", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
          </div>
          <Settings m={m} prefs={prefs} change={change} alpine={alpine} chooseLook={chooseLook} />
        </div>
        <ProfilePanel key={id} m={m} me={me} />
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
                    : classes(m.schedules[d]).length
                      ? "studyDay"
                      : ""
                }
              />
            </button>
          ))}
        </div>
      </section>
      <div className="personal" data-split={!prefs.duty && !prefs.tasks && !prefs.study && (!prefs.first || prefs.first === "study")}>
        {!prefs.study && (
          <section
            className="glass dayPanel academy"
            style={{ order: prefs.first === "study" ? -1 : 0 }}
          >
            <header>
              <span className="badge3">
                {alpine ? <Emblem kind="study" /> : <GraduationCap />}
              </span>
              <h3>Занятия</h3>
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
                План дня <ChevronRight />
              </button>
            </header>
            {next ? (
              <button
                className="nextClass"
                onClick={() => m.openPlanner(next.date)}
              >
                {alpine && <TimeRail start={next.start} end={next.end} />}
                <span className="when">
                  {next.date === today
                    ? "Сегодня"
                    : next.date === m.tomorrowISO
                      ? "Завтра"
                      : formatRuDate(next.date)}{" "}
                 {!alpine && <>· {next.start} – {next.end}</>}
                </span>
                <strong>{next.title}</strong>
                <span>
                  {alpine ? <AlpineIcon name="pin" /> : <MapPin />}
                  {next.place} · {next.teacher}
                </span>
                <span className="countdown">
                  {alpine ? <AlpineIcon name="clock" /> : <Clock3 />}
                  {next.date === today && next.start <= time
                    ? "Сейчас идёт"
                    : "До начала " + countdown(left)}
                </span>
                {upcoming[1] && (
                  <span>
                    Далее ·{" "}
                    {upcoming[1].date !== today
                      ? formatRuDate(upcoming[1].date) + " · "
                      : ""}
                    {upcoming[1].start} · {upcoming[1].title}
                  </span>
                )}
              </button>
            ) : (
              <p>Предстоящих занятий нет</p>
            )}
            {study.length > 0 && (
              <details className="suite">
                <summary>Все занятия · {study.length}</summary>
                {study.map((l) => (
                  <p key={l.id}>
                    {l.start} – {l.end} · {l.title} · {l.place}
                  </p>
                ))}
              </details>
            )}
          </section>
        )}
        {!prefs.duty && (
          <section
            className="glass dayPanel service"
            style={{ order: prefs.first === "duty" ? -1 : 0 }}
          >
            <header>
              <span className="badge3">
                {alpine ? <Emblem kind="duty" /> : <ShieldCheck />}
              </span>
              <h3>Мой наряд</h3>
            </header>
            {!duties.length && (
              <p>
                {id ? "Впереди нет назначений" : "Сначала выберите профиль"}
              </p>
            )}
            {duties.map((s) => {
              const seen = acknowledged(m.hub.acks, s.date, s.id, id);
              const mins = s.start
                ? Math.ceil(
                    (+new Date(s.date + "T" + s.start) - +clock) / 60000,
                  )
                : 0;
              return (
                <div key={s.date + s.id} className="dutyEntry" data-timed={!!s.start}>
                  {alpine && s.start && <TimeRail start={s.start} end={s.end} overnight={overnight(s)} />}
                  <span className="when">
                    {s.date === today
                      ? "Сегодня"
                      : s.date === m.tomorrowISO
                        ? "Завтра"
                        : formatRuDate(s.date)}
                    {!alpine && s.start &&
                      " · " +
                        s.start +
                        " – " +
                        s.end +
                        (overnight(s) ? " (+1 день)" : "")}
                  </span>
                  <strong>{s.title}</strong>
                  {s.start && (
                    <span>
                      {mins > 0
                        ? "Через " + countdown(mins)
                        : overnight(s) || s.end > time
                          ? "Идёт смена"
                          : "Смена завершена"}
                    </span>
                  )}
                  {m.teamEnabled && (
                    <button
                      disabled={seen}
                      onClick={() =>
                        m.act({ kind: "ack", date: s.date, id: s.id })
                      }
                    >
                      {seen ? "Ознакомлен" : "Подтвердить ознакомление"}
                    </button>
                  )}
                </div>
              );
            })}
          </section>
        )}
        {!prefs.tasks && (
          <section
            className="glass dayPanel checklist"
            style={{ order: prefs.first === "tasks" ? -1 : 0 }}
          >
            <header>
              <span className="badge3">
                {alpine ? <Emblem kind="tasks" /> : <ClipboardCheck />}
              </span>
              <h3>Мои поручения</h3>
              <span>{tasks.length}</span>
            </header>
            {!tasks.length && (
              <p>
                {id ? "Все поручения выполнены" : "Сначала выберите профиль"}
              </p>
            )}
            {tasks.map(({ date, item }) => (
              <button key={date + item.id} onClick={() => m.openPlanner(date)}>
                <span>
                  {item.title}
                  <small>
                    {date < today
                      ? "Просрочено · "
                      : date === today
                        ? "Сегодня · "
                        : "До "}
                    {formatRuDate(date)}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </section>
        )}
      </div>
      <Warnings m={m} date={today} personal />
      {m.teamEnabled && !prefs.feed && <Bulletins m={m} alpine={alpine} />}
      {m.teamEnabled && (id || m.isUserAdmin) && <Exchanges m={m} alpine={alpine} />}
    </>
  );
}
