import { MemberCard } from "./Reports";
import { Dashboard } from "./Dashboard";
import { PlanLink } from "./Planner";
import { Crystal } from "./Crystal";
import { Count } from "./MotionKit";
import { useDirection } from "./effects";
import React, { useEffect, useRef, useState } from "react";
import {
  motion as M,
  AnimatePresence,
  useReducedMotion,
  animate,
} from "motion/react";
import {
  GraduationCap,
  BrushCleaning,
  MapPin,
  BriefcaseBusiness,
  Check,
  ShieldCheck,
  Share,
  Star,
  CalendarDays,
  Bed,
  ClipboardList,
  X,
  TriangleAlert,
  CheckCircle2,
} from "lucide-react";
import { addDaysISO, daysDiff, formatRuDate } from "./dates";
import Actions from "./Actions";
import type { useDuty } from "./useDuty";
export type Model = ReturnType<typeof useDuty>;
export const spring = { type: "spring" as const, stiffness: 420, damping: 36 };
const dateLabel = (iso: string) =>
  new Date(iso + "T12:00").toLocaleDateString("ru-RU", {
    weekday: "short",
    day: "numeric",
    month: "long",
  });
function glyph(title: string) {
  return /уборк/i.test(title)
    ? BrushCleaning
    : /располож/i.test(title)
      ? MapPin
      : /класс/i.test(title)
        ? GraduationCap
        : /батаре/i.test(title)
          ? ShieldCheck
          : BriefcaseBusiness;
}
function shifts(n: number) {
  return n % 100 >= 11 && n % 100 <= 14
    ? "смен"
    : n % 10 === 1
      ? "смена"
      : [2, 3, 4].includes(n % 10)
        ? "смены"
        : "смен";
}
export function Balance({ model: m }: { model: Model }) {
  const { index, min, max, stdDev } = m.fairnessMetrics;
  const [value, setValue] = useState(0),
    last = useRef(0),
    reduce = useReducedMotion();
  useEffect(() => {
    const run = animate(last.current, index, {
      duration: reduce ? 0 : 0.9,
      delay: !reduce && document.querySelector(".launch") ? 1.24 : 0,
      ease: "easeOut",
      onUpdate: (n) => {
        last.current = n;
        setValue(Math.round(n));
      },
    });
    return () => run.stop();
  }, [index, reduce]);
  return (
    <div className="balance">
      <Crystal />
      <div className="metrics">
        <h2>
          Баланс <span>· 30 дней</span>
        </h2>
        <strong>{value}%</strong>
        <p>
          {min === max ? min : min + "–" + max} {shifts(max)}{" "}
          <span title="Стандартное отклонение">
            · σ <Count n={stdDev} places={2} />
          </span>
        </p>
      </div>
      <div
        className="track"
        role="progressbar"
        aria-label="Баланс за 30 дней"
        aria-valuenow={index}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div style={{ width: value + "%" }}>
          <i key={index} />
        </div>
      </div>
      {m.monthHoleCount > 0 && (
        <button
          className="holes"
          onClick={() => {
            m.setShowOnlyUnassigned(true);
            m.setDayFilterMode("ALL_MONTH");
            m.setTab("SCHEDULE");
          }}
        >
          Свободных задач · {m.monthHoleCount}
        </button>
      )}
    </div>
  );
}
type Slot = {
  id: string;
  title: string;
  memberId?: string;
  isPenalty?: boolean;
  reason?: string;
  isManual?: boolean;
  unassignedReason?: string;
};
type Selection = { iso: string; slot: Slot };
function Details({
  selected: { iso, slot },
  model: m,
  close,
}: {
  selected: Selection;
  model: Model;
  close: () => void;
}) {
  const person = m.getMember(slot.memberId),
    Icon = glyph(slot.title);
  const [card, setCard] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const flip = (open: boolean) => {
    setCard(open);
    requestAnimationFrame(() => {
      const button = open ? back.current : launch.current;
      button?.focus({ preventScroll: true });
      if (open) dialog.current?.querySelector(".detail")?.scrollTo(0, 0);
      else button?.scrollIntoView({ block: "nearest" });
    });
  };
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => {
      node.close();
    };
  }, []);
  let total = 0,
    same = 0,
    rest = 30;
  for (let i = 1; i <= 30 && person; i++) {
    const day = m.schedules[addDaysISO(iso, -i)];
    const slots = (day?.slots || []).filter(
      (s) => s.memberId === person.id && !s.isPenalty,
    );
    const n = slots.length + Number(!!day?.batteryDutyIds?.includes(person.id));
    total += n;
    same += slots.filter((s) => s.title === slot.title).length;
    if (n) rest = Math.min(rest, i - 1);
  }
  const edit = () => {
    close();
    m.setAssignMode(slot.isPenalty ? "PENALTY" : "REGULAR");
    m.setModalSlot({ date: iso, slot });
  };
  return (
    <dialog
      ref={dialog}
      className="dialog2"
      aria-label={card ? "Карточка бойца" : "Детали назначения"}
      onCancel={(e) => {
        e.preventDefault();
        card ? flip(false) : close();
      }}
    >
      <M.div
        className="veil"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={close}
      />
      <M.section
        className="detail"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%", transition: { duration: 0.21 } }}
        transition={spring}
        drag={card ? false : "y"}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        dragListener={true}
        onDragEnd={(_, i) => {
          if (i.offset.y > 90 || i.velocity.y > 600) close();
        }}
      >
        <div className="grip" />
        <div className="person">
          <span className="pict">
            <Icon />
          </span>
          <div>
            <h2>{person?.fullName || "Не назначен"}</h2>
            <p>
              {slot.title} · {formatRuDate(iso)}
            </p>
          </div>
          <button className="circle" aria-label="Закрыть" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {card && person ? (
          <>
            <button
              type="button"
              className="secondary"
              ref={back}
              onClick={() => flip(false)}
            >
              ← К назначению
            </button>
            <div className="suite">
              <MemberCard model={m} id={String(person.id)} initialDate={iso} />
            </div>
          </>
        ) : (
          <>
            {person && (
              <>
                <h3>
                  {slot.reason ? "Почему выбран" : "Нагрузка до назначения"}
                </h3>
                <dl>
                  {[
                    [CalendarDays, "Смен за 30 дней", total],
                    [Bed, "Дней отдыха", rest === 30 ? "30+" : rest],
                    [ClipboardList, "Таких задач", same],
                  ].map(([Sym, text, num]: any) => (
                    <div key={text}>
                      <dt>
                        <Sym size={20} />
                        {text}
                      </dt>
                      <dd>{num}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
            <div className="basis">
              <Star size={19} />
              <span>
                {slot.isPenalty
                  ? "Штрафная задача не влияет на очередь"
                  : slot.reason?.split(" · ")[0] ||
                    (person
                      ? slot.isManual
                        ? "Ручное назначение"
                        : "Причина не сохранена для этой смены"
                      : slot.unassignedReason || "Ожидает назначения")}
              </span>
            </div>
            {slot.reason?.includes("поправка") && (
              <small>
                {slot.reason.split(" · ").find((s) => s.includes("поправка"))}
              </small>
            )}
            {person && (
              <button
                className="secondary"
                type="button"
                ref={launch}
                onClick={() => flip(true)}
              >
                Открыть карточку бойца
              </button>
            )}
            {m.isUserAdmin && (
              <button className="secondary" onClick={edit}>
                Изменить назначение
              </button>
            )}
            <button className="primary" onClick={close}>
              Понятно
            </button>
          </>
        )}
      </M.section>
    </dialog>
  );
}
function Day({
  model: m,
  iso,
  choose,
}: {
  model: Model;
  iso: string;
  choose: (item: Selection) => void;
}) {
  const day = m.schedules[iso] || {},
    personal = m.mode === "Мои дежурства";
  const slots: Slot[] = (day.slots || []).filter(
    (s) => !personal || String(s.memberId) === m.who,
  );
  const duty = (day.batteryDutyIds || []).filter(
    (id) => !personal || String(id) === m.who,
  );
  const prior = m.mine[m.mine.indexOf(iso) - 1];
  const [copied, mark] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => mark(false), 1400);
    return () => clearTimeout(t);
  }, [copied]);
  async function share() {
    const lines = [
      formatRuDate(iso),
      day.note,
      duty.length
        ? "Наряд по батарее · " + duty.map((id) => m.getName(id)).join(", ")
        : "",
      ...slots.map(
        (s) =>
          s.title +
          " — " +
          m.getName(s.memberId) +
          (s.isPenalty ? " (штраф)" : ""),
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.filter(Boolean).join("\n"));
      mark(true);
      m.showToast("Скопировано для чата");
    } catch {
      m.showToast("Не удалось скопировать расписание");
    }
  }
  return (
    <section className="roster day2">
      <div className="dayhead">
        <h2>
          {m.mode === "Неделя"
            ? new Date(iso + "T12:00").toLocaleDateString("ru-RU", {
                weekday: "long",
              })
            : m.labelFor(iso)}
        </h2>
        <time dateTime={iso}>
          {dateLabel(iso)}
          {iso.slice(0, 4) !== m.todayISO.slice(0, 4) && " " + iso.slice(0, 4)}
        </time>
        {personal ? (
          iso > m.todayISO && (
            <button className="ics" onClick={() => m.calendarFile(iso)}>
              В календарь
            </button>
          )
        ) : (
          <button
            className="share"
            aria-label={"Скопировать за " + iso}
            onClick={share}
          >
            {copied ? (
              <Check className="checked" size={20} />
            ) : (
              <Share size={20} />
            )}
          </button>
        )}
      </div>
      {personal && prior && (
        <p className="rest">
          Дней отдыха после {formatRuDate(prior)} · {daysDiff(iso, prior) - 1}
        </p>
      )}
      {!personal && <PlanLink model={m} date={iso} />}
      {day.note && <p className="note">{day.note}</p>}
      <div className="list2">
        {duty.length > 0 && (
          <div className="item guard2">
            <span className="pict">
              <ShieldCheck />
            </span>
            <div>
              <strong>Наряд по батарее</strong>
              <p>{duty.map((id) => m.getMember(id)?.fullName).join(", ")}</p>
            </div>
          </div>
        )}
        {slots.map((slot, i) => {
          const Icon = slot.isPenalty ? TriangleAlert : glyph(slot.title);
          const person = m.getMember(slot.memberId);
          return (
            <M.button
              key={slot.id}
              style={{ "--row": Math.min(5, i) } as React.CSSProperties}
              layout="position"
              whileTap={{ scale: 0.975, backgroundColor: "var(--tint)" }}
              transition={spring}
              className={"item " + (slot.isPenalty ? "penalty" : "")}
              onClick={() => {
                m.haptic();
                choose({ iso, slot });
              }}
            >
              <span className="pict">
                <Icon size={21} />
              </span>
              <div>
                <strong>{slot.title}</strong>
                <p
                  key={slot.memberId}
                  className="assignee"
                  data-flight={person ? iso + "-" + person.id : undefined}
                >
                  {person?.fullName || "Не назначен"}
                </p>
                {m.warnFor(m.schedules, iso, slot) && (
                  <small>Второй день подряд</small>
                )}
              </div>
              {person && <span className="squad">{person.squad} отд.</span>}
            </M.button>
          );
        })}
        {!slots.length && !duty.length && (
          <p className="empty">
            <CheckCircle2 size={18} />
            Задач нет
          </p>
        )}
      </div>
    </section>
  );
}
export function Home({ model: m, alpine, chooseLook }: { model: Model; alpine: boolean; chooseLook: (enabled: boolean) => void }) {
  const direction = useDirection(
    ["Обзор", "Неделя", "Мои дежурства"].indexOf(m.mode) * 100000 + m.offset,
  );
  const [selected, choose] = useState<Selection | null>(null);
  return (
    <>
      {m.mode === "Обзор" && <Dashboard model={m} alpine={alpine} chooseLook={chooseLook} />}
      {m.mode === "Обзор" && (
        <div className="cap secondary">
          <Balance model={m} />
        </div>
      )}
      <div className="segment">
        {["Обзор", "Неделя", "Мои дежурства"].map((label) => (
          <button
            aria-pressed={m.mode === label}
            onClick={() => {
              m.haptic();
              m.modeSet(label);
            }}
            key={label}
          >
            {label === m.mode && (
              <M.span layoutId="selector" transition={spring} />
            )}
            <b>{label}</b>
          </button>
        ))}
      </div>
      <div className="actions">
        <Actions {...m} />
      </div>
      <M.div
        key={m.mode + m.offset}
        initial={{ opacity: 0, x: direction * 22, scale: 0.976 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="agenda"
      >
        {m.rows.map((iso) => (
          <Day key={iso} model={m} iso={iso} choose={choose} />
        ))}
      </M.div>
      <AnimatePresence>
        {selected && (
          <Details model={m} selected={selected} close={() => choose(null)} />
        )}
      </AnimatePresence>
    </>
  );
}
