import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatRuDate, monthInfo, toISO } from "./dates";
import { overnight, shifts } from "../supabase/functions/_shared/day.mjs";

const kinds = { regular: "Смена", battery: "Батарея", penalty: "Штраф" };
const kind = (job) =>
  job.id === "battery" ? "battery" : job.isPenalty ? "penalty" : "regular";

export function MemberCalendar({ model: m, id, initialDate }) {
  const [selected, select] = useState(initialDate);
  const details = useRef(null);
  function showDay(date) {
    select(date);
    requestAnimationFrame(() => {
      details.current?.scrollIntoView({ block: "nearest" });
    });
  }
  const month = monthInfo(selected);
  const jobs = (date) => shifts(m.schedules[date], id, m.hub.rules);
  const byDay = new Map(month.datesList.map((date) => [date, jobs(date)]));
  const duties = [...byDay.values()].filter((list) => list.length);
  const selectedJobs = byDay.get(selected);
  function move(delta) {
    const next = monthInfo(
      toISO(new Date(month.year, month.month - 1 + delta, 1)),
    );
    select(
      next.datesList.find((date) => jobs(date).length) || next.firstDateISO,
    );
  }
  return (
    <section className="memberCal" aria-label="Календарь назначений">
      <div className="memberMonth">
        <button
          type="button"
          aria-label="Предыдущий месяц"
          onClick={() => move(-1)}
        >
          <ChevronLeft size={19} />
        </button>
        <strong aria-live="polite">{month.monthTitle}</strong>
        <button
          type="button"
          aria-label="Следующий месяц"
          onClick={() => move(1)}
        >
          <ChevronRight size={19} />
        </button>
      </div>
      <div className="memberGrid">
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => (
          <span key={day} aria-hidden="true">
            {day}
          </span>
        ))}
        {month.cells.map((cell, index) => {
          if (!cell) return <span key={index} aria-hidden="true" />;
          const { dayNum, iso } = cell;
          const list = byDay.get(iso);
          const markers = [...new Set(list.map(kind))];
          const summary = list
            .map((job) => (job.isPenalty ? "Штраф · " : "") + job.title)
            .join(", ");
          return (
            <button
              type="button"
              key={iso}
              data-date={iso}
              data-duty={list.length > 0}
              aria-label={
                formatRuDate(iso) + " · " + (summary || "Нет назначений")
              }
              aria-current={iso === m.todayISO ? "date" : undefined}
              aria-pressed={iso === selected}
              onClick={() => showDay(iso)}
            >
              {dayNum}
              <span aria-hidden="true">
                {markers.map((k) => (
                  <i key={k} data-kind={k} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="memberLegend">
        {Object.entries(kinds).map(([k, label]) => (
          <span key={k}>
            <i data-kind={k} />
            {label}
          </span>
        ))}
      </div>
      <div className="memberSummary">
        <span>Дней в наряде · {duties.length}</span>
        <button type="button" onClick={() => showDay(m.todayISO)}>
          Сегодня
        </button>
      </div>
      <div ref={details} className="memberDay" aria-live="polite">
        <strong>{formatRuDate(selected)}</strong>
        {selectedJobs.length === 0 && <p>Нет назначений</p>}
        {selectedJobs.map((job) => (
          <p key={job.id}>
            <i aria-hidden="true" data-kind={kind(job)} />
            <span>
              {job.title}
              {job.isPenalty && " · Штраф"}
              {job.start && job.end && (
                <time>
                  {job.start}–{job.end}
                  {overnight(job) && " · до следующего дня"}
                </time>
              )}
            </span>
          </p>
        ))}
      </div>
    </section>
  );
}
