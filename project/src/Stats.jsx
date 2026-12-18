import {Journal} from "./Cabinet";
import { Count } from "./MotionKit";
import { motion, useReducedMotion } from "motion/react";
import { Team, Reports } from "./Reports";
import React from "react";
export default function Stats(props) {
  const reduced = useReducedMotion();
  const {
    HighlightText,
    SQUAD_BADGE,
    STATUS_INFO,
    allWorkloadTitles,
    createLogAndBackup,
    filteredStatsList,
    isUserAdmin,
    logs,
    maxSum,
    members,
    peak,
    pushToCloudNow,
    removeAbsence,
    setAbsenceForm,
    setAbsenceModalMember,
    setMembers,
    setStatCustomFrom,
    setStatCustomTo,
    setStatDateScope,
    setStatSearch,
    setStatSortBy,
    setStatSquadFilter,
    setStatTaskFilter,
    statCustomFrom,
    statCustomTo,
    statDateScope,
    statSearch,
    statSortBy,
    statSquadFilter,
    statTaskFilter,
    todayISO,
    totals,
    value,
  } = props;
  return (
    <>
      <Journal m={props}/>
      <Team model={props} />
      <Reports model={props} />
      <div className="p-3 space-y-3 fade-in">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 20V12M12 20V4M19 20V8" />
              </svg>{" "}
              Нагрузки
            </h2>
            <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded-lg">
              <Count n={filteredStatsList.length} /> чел.
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="🔍 Фамилия"
              value={statSearch}
              onChange={(e) => setStatSearch(e.target.value)}
              className="px-2.5 py-1.5 border rounded-xl text-xs font-semibold dark:bg-slate-800 dark:border-slate-700"
            />
            <select
              value={statDateScope}
              onChange={(e) => setStatDateScope(e.target.value)}
              className="px-2 py-1.5 border rounded-xl text-xs font-bold dark:bg-slate-800 dark:border-slate-700"
            >
              <option value="ALL">Всё время</option>
              <option value="MONTH">Этот месяц</option>
              <option value="CUSTOM">Свой диапазон</option>
            </select>
          </div>
          {statDateScope === "CUSTOM" && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={statCustomFrom}
                onChange={(e) => setStatCustomFrom(e.target.value)}
                className="px-2 py-1 border rounded-lg text-xs dark:bg-slate-800 dark:border-slate-700"
              />
              <input
                type="date"
                value={statCustomTo}
                onChange={(e) => setStatCustomTo(e.target.value)}
                className="px-2 py-1 border rounded-lg text-xs dark:bg-slate-800 dark:border-slate-700"
              />
            </div>
          )}
          <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {[
              { id: 0, label: "Все" },
              { id: 1, label: "1 отд" },
              { id: 2, label: "2 отд" },
              { id: 3, label: "3 отд" },
            ].map((sq) => (
              <button
                key={sq.id}
                onClick={() => setStatSquadFilter(sq.id)}
                className={`py-1 rounded-lg text-[11px] font-bold ${statSquadFilter === sq.id ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs" : "text-slate-500"}`}
              >
                {sq.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={statTaskFilter}
              onChange={(e) => {
                const v = e.target.value;
                setStatTaskFilter(v);
                setStatSortBy(v === "ALL" ? "TOTAL_DESC" : "TASK_DESC");
              }}
              className="px-2 py-1.5 border rounded-xl text-xs font-bold dark:bg-slate-800 dark:border-slate-700"
            >
              <option value="ALL">Все виды</option>
              <option value="BATTERY">🛡️ Батарея</option>
              {allWorkloadTitles.map((t) => (
                <option key={t} value={t}>
                  📌 {t}
                </option>
              ))}
              <option value="PENALTY">⚠ Штрафные</option>
            </select>
            <select
              value={statSortBy}
              onChange={(e) => setStatSortBy(e.target.value)}
              className="px-2 py-1.5 border rounded-xl text-xs font-bold dark:bg-slate-800 dark:border-slate-700"
            >
              <option value="TOTAL_DESC">Смен ↓</option>
              <option value="TOTAL_ASC">Смен ↑</option>
              <option value="TASK_DESC">По задаче</option>
              <option value="NAME_ASC">А–Я</option>
            </select>
          </div>
        </div>
        {filteredStatsList.length > 0 && (
          <div className="panel">
            <h3>Смены по отделениям</h3>
            <small>По выбранным фильтрам · всего и в среднем на человека</small>
            {Object.entries(totals).map(([k, t]) => (
              <div key={k}>
                <div className="flex justify-between mt-3">
                  <span>
                    {k} отд. · {t.n} чел.
                  </span>
                  <span>
                    <Count n={t.sum} /> · <Count n={t.sum / t.n} places={1} />
                  </span>
                </div>
                <div className="bar">
                  <motion.div
                    initial={{ width: 0 }}
                    transition={{ duration: reduced ? 0 : 0.44 }}
                    animate={{ width: (100 * t.sum) / maxSum + "%" }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="space-y-2">
          {filteredStatsList.map((st, i) => (
            <div
              key={st.id}
              style={
                /** @type {React.CSSProperties} */ ({ "--row": Math.min(i, 5) })
              }
              className="statRow bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-200 dark:border-slate-800 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${SQUAD_BADGE[st.squad]}`}
                  >
                    {st.squad}
                  </span>
                  <span className="font-extrabold text-sm truncate">
                    <HighlightText text={st.fullName} query={statSearch} />
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${STATUS_INFO[st.status].color}`}
                  >
                    {STATUS_INFO[st.status].label}
                  </span>
                </div>
                <div className="text-xl font-extrabold text-indigo-700 dark:text-indigo-400">
                  <Count n={value(st)} />
                </div>
              </div>
              <div className="bar" aria-label={"Смен по фильтру " + value(st)}>
                <motion.div
                  initial={{ width: 0 }}
                  transition={{ duration: reduced ? 0 : 0.44 }}
                  animate={{ width: (100 * value(st)) / peak + "%" }}
                />
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                {allWorkloadTitles.map((title) => (
                  <div
                    key={title}
                    className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                  >
                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400 truncate pr-1">
                      {title}
                    </span>
                    <span className="font-extrabold text-indigo-700 dark:text-indigo-400">
                      {st.byTitle[title] || 0}
                    </span>
                  </div>
                ))}
                <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400">
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6Z" />
                    </svg>{" "}
                    Батарея
                  </span>
                  <span className="font-extrabold text-amber-900 dark:text-amber-300">
                    {st.batteryCount || 0}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-400">
                    ⚠ Штраф
                  </span>
                  <span className="font-extrabold text-rose-900 dark:text-rose-300">
                    {st.penaltyShifts || 0}
                  </span>
                </div>
              </div>

              {(st.absences || []).length > 0 && (
                <div className="mt-2 space-y-1">
                  {(st.absences || []).map((a, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-[10px] p-1.5 rounded bg-rose-50 dark:bg-rose-950/40"
                    >
                      <span>
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M5 5L19 19M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12" />
                        </svg>{" "}
                        {a.from}…{a.to} {a.reason && `(${a.reason})`}
                      </span>
                      {isUserAdmin && (
                        <button
                          onClick={() => removeAbsence(st.id, i)}
                          className="text-rose-600 font-bold"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {isUserAdmin && (
                <div className="mt-2 flex gap-1 flex-wrap">
                  <select
                    value={st.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value;
                      const nextMembers = members.map((x) =>
                        x.id === st.id ? { ...x, status: nextStatus } : x,
                      );
                      const { nextLogs } = createLogAndBackup(
                        "👤 Статус",
                        `${st.fullName}: ${STATUS_INFO[nextStatus].label}`,
                        false,
                        "STATUS",
                      );
                      setMembers(nextMembers);
                      pushToCloudNow({ members: nextMembers, logs: nextLogs });
                    }}
                    className={`text-[10px] font-bold px-1.5 py-1 rounded-lg border ${STATUS_INFO[st.status].color}`}
                  >
                    <option value="ACTIVE">В строю</option>
                    <option value="SICK">Больничный</option>
                    <option value="LEAVE">Отпуск</option>
                  </select>
                  <button
                    onClick={() => {
                      setAbsenceModalMember(st);
                      setAbsenceForm({
                        from: todayISO,
                        to: todayISO,
                        reason: "",
                      });
                    }}
                    className="text-[10px] font-bold px-1.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400"
                  >
                    🚫 Отсутствие
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
