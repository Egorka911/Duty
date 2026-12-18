import { PlanLink } from "./Planner";
import { Moves, Count } from "./MotionKit";
import React from "react";
function dialog(label, close) {
  return {
    role: "dialog",
    "aria-label": label,
    "aria-modal": true,
    tabIndex: -1,
    ref: (node) => {
      if (
        node &&
        !node.contains(document.activeElement) &&
        !node.dataset.focused
      ) {
        node.dataset.focused = "yes";
        node.focus();
      }
    },
    onClick: (e) => {
      if (e.target === e.currentTarget) close();
    },
    onKeyDown: (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
      if (e.key !== "Tab") return;
      const controls = [
        ...e.currentTarget.querySelectorAll(
          "button,input,select,textarea,a[href]",
        ),
      ].filter((x) => !x.disabled && x.getClientRects().length);
      const first = controls[0],
        last = controls.at(-1);
      if (
        first &&
        ((e.shiftKey && [first, e.currentTarget].includes(e.target)) ||
          (!e.shiftKey && e.target === last))
      ) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    },
  };
}
export default function Dialogs(props) {
  const {
    SQUAD_BADGE,
    STATUS_INFO,
    absenceForm,
    absenceModalMember,
    addAbsence,
    addSlotDate,
    applyCopyDayStructure,
    assignMode,
    batteryModalDate,
    candidates,
    confirmDialog,
    copyModalDate,
    copyRange,
    customSlotTitle,
    detail,
    executeRecalculateRange,
    explain,
    fixed,
    formatRuDate,
    getAssignmentWarnings,
    getMember,
    handleAddCustomSlotToDay,
    handleAssignMember,
    inAbsence,
    isUserAdmin,
    jumpToMember,
    members,
    modalSlot,
    noteModalDate,
    noteText,
    plan,
    quickViewDate,
    recalcConfirm,
    recalcModalOpen,
    recalcRange,
    replaceWithBestCandidate,
    replaceWithRandomLeastLoaded,
    rows,
    saveDayNote,
    savePlan,
    schedules,
    searchOpen,
    setAbsenceForm,
    setAbsenceModalMember,
    setAddSlotDate,
    setAssignMode,
    setBatteryModalDate,
    setConfirmDialog,
    setCopyModalDate,
    setCopyRange,
    setCustomSlotTitle,
    setDayFilterMode,
    setModalSlot,
    setNoteModalDate,
    setNoteText,
    setPlan,
    setQuickViewDate,
    setRecalcConfirm,
    setRecalcModalOpen,
    setRecalcRange,
    setSearchOpen,
    setSelectedDayISO,
    setStatSearch,
    setTab,
    start,
    statSearch,
    toggleBatteryDutyMember,
    value,
    waiting,
    warnFor,
  } = props;
  return (
    <>
      {" "}
      {/* БЫСТРЫЙ ПРОСМОТР ДНЯ ИЗ КАЛЕНДАРЯ */}
      {quickViewDate && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
          onClick={() => setQuickViewDate(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl p-5 space-y-4 modal-enter max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b dark:border-slate-800 pb-3">
              <div>
                <div className="text-base font-extrabold capitalize">
                  {formatRuDate(quickViewDate)}
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  {quickViewDate}
                </div>
              </div>
              <button
                onClick={() => setQuickViewDate(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <PlanLink model={props} date={quickViewDate} />
            {schedules[quickViewDate]?.note && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-xs font-bold text-amber-900 dark:text-amber-200">
                📝 {schedules[quickViewDate].note}
              </div>
            )}

            {schedules[quickViewDate]?.batteryDutyIds?.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                <div className="text-[10px] font-extrabold uppercase text-amber-800 dark:text-amber-300 mb-1">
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
                  Наряд по батарее
                </div>
                <div className="text-sm font-bold text-amber-950 dark:text-amber-200">
                  {schedules[quickViewDate].batteryDutyIds
                    .map((id) => getMember(id)?.fullName)
                    .join(", ")}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[10px] font-extrabold uppercase text-slate-400">
                Задачи на день
              </div>
              {!schedules[quickViewDate]?.slots ||
              schedules[quickViewDate].slots.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-400 border border-dashed dark:border-slate-700 rounded-xl">
                  Задач нет
                </div>
              ) : (
                schedules[quickViewDate].slots.map((slot) => {
                  const m = getMember(slot.memberId);
                  return (
                    <div
                      key={slot.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between ${slot.isPenalty ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400 mb-0.5">
                          {slot.title}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-sm font-bold truncate ${m ? "text-slate-900 dark:text-white" : "text-slate-400"}`}
                          >
                            {m ? m.fullName : "Не назначен"}
                          </span>
                          {m && (
                            <span
                              className={`text-[9px] font-bold px-1 rounded ${SQUAD_BADGE[m.squad]}`}
                            >
                              {m.squad} отд.
                            </span>
                          )}
                        </div>
                        {warnFor(schedules, quickViewDate, slot) && (
                          <small className="notice">Второй день подряд</small>
                        )}
                        {slot.reason && m && (
                          <button
                            className="why"
                            onClick={() => explain(slot.reason)}
                          >
                            Почему выбран
                          </button>
                        )}
                      </div>
                      {isUserAdmin && (
                        <button
                          onClick={() => {
                            setQuickViewDate(null);
                            setAssignMode(
                              slot.isPenalty ? "PENALTY" : "REGULAR",
                            );
                            setModalSlot({ date: quickViewDate, slot });
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-xs font-bold shadow-xs shrink-0"
                        >
                          ✏️
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {isUserAdmin && (
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  onClick={() => {
                    setQuickViewDate(null);
                    setAddSlotDate(quickViewDate);
                  }}
                  className="py-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-xs font-bold rounded-xl"
                >
                  + Задача
                </button>
                <button
                  onClick={() => {
                    setQuickViewDate(null);
                    setSelectedDayISO(quickViewDate);
                    setDayFilterMode("SINGLE_DAY");
                    setTab("SCHEDULE");
                    setTimeout(
                      () =>
                        document
                          .getElementById(`day-card-${quickViewDate}`)
                          ?.scrollIntoView({ behavior: "smooth" }),
                      100,
                    );
                  }}
                  className="py-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 text-xs font-bold rounded-xl"
                >
                  🔍 В списке
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {/* ПОИСК */}
      {searchOpen && (
        <div
          {...dialog("Поиск", () => setSearchOpen(false))}
          className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-4 pt-16 modal-enter"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-4 space-y-3 border dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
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
                  <path d="M17 17L22 22M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10" />
                </svg>{" "}
                Поиск бойца
              </h3>
              <button
                onClick={() => setSearchOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold"
              >
                ✕
              </button>
            </div>
            <input
              autoFocus
              type="text"
              placeholder="Фамилия..."
              value={statSearch}
              onChange={(e) => setStatSearch(e.target.value)}
              className="w-full px-3 py-2 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
            />
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {statSearch.trim() &&
                !members.some((m) =>
                  m.fullName
                    .toLowerCase()
                    .includes(statSearch.trim().toLowerCase()),
                ) && (
                  <p role="status" className="p-5 text-sm text-center">
                    Никого не нашли. Проверьте фамилию.
                  </p>
                )}
              {members
                .filter(
                  (m) =>
                    !statSearch.trim() ||
                    m.fullName
                      .toLowerCase()
                      .includes(statSearch.trim().toLowerCase()),
                )
                .map((m) => (
                  <button
                    key={m.id}
                    onClick={() => jumpToMember(m.id)}
                    className="w-full text-left p-2 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <div>
                      <div className="text-xs font-bold">{m.fullName}</div>
                      <div className="text-[10px] text-slate-500">
                        {m.squad} отд. • {STATUS_INFO[m.status].label}
                      </div>
                    </div>
                    <span className="text-indigo-600 dark:text-indigo-400 font-bold text-xs">
                      →
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
      {/* МОДАЛКА ЗАМЕТКИ */}
      {noteModalDate && (
        <div
          {...dialog("Заметка", () => setNoteModalDate(null))}
          className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl p-4 space-y-3 modal-enter">
            <div className="flex items-center justify-between border-b dark:border-slate-800 pb-2">
              <div className="text-sm font-extrabold">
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
                  <path d="M4 20L5 15L17 3L21 7L9 19ZM14 6L18 10" />
                </svg>{" "}
                Заметка • {formatRuDate(noteModalDate)}
              </div>
              <button
                onClick={() => setNoteModalDate(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold"
              >
                ✕
              </button>
            </div>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Например: ПХД после обеда"
              className="w-full px-3 py-2 border rounded-xl text-xs dark:bg-slate-800 dark:border-slate-700"
            />
            <button
              onClick={saveDayNote}
              className="w-full py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl"
            >
              Сохранить
            </button>
          </div>
        </div>
      )}
      {/* МОДАЛКА КОПИРОВАНИЯ */}
      {copyModalDate && (
        <div
          {...dialog("Копирование", () => setCopyModalDate(null))}
          className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl p-4 space-y-3 modal-enter">
            <div className="flex items-center justify-between border-b dark:border-slate-800 pb-2">
              <div className="text-sm font-extrabold">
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
                  <path d="M7 7H21V21H7ZM3 15V3H15" />
                </svg>{" "}
                Копировать структуру из {formatRuDate(copyModalDate)}
              </div>
              <button
                onClick={() => setCopyModalDate(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">
                  С
                </label>
                <input
                  type="date"
                  value={copyRange.from}
                  onChange={(e) =>
                    setCopyRange({ ...copyRange, from: e.target.value })
                  }
                  className="w-full px-2 py-1 border rounded-lg text-xs dark:bg-slate-800 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">
                  По
                </label>
                <input
                  type="date"
                  value={copyRange.to}
                  onChange={(e) =>
                    setCopyRange({ ...copyRange, to: e.target.value })
                  }
                  className="w-full px-2 py-1 border rounded-lg text-xs dark:bg-slate-800 dark:border-slate-700"
                />
              </div>
            </div>
            <p className="text-[10px] text-slate-500">
              Копируется только структура (типы задач). Назначения будут
              пустыми.
            </p>
            <button
              onClick={applyCopyDayStructure}
              className="w-full py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl"
            >
              Применить
            </button>
          </div>
        </div>
      )}
      {/* МОДАЛКА ОТСУТСТВИЯ */}
      {absenceModalMember && (
        <div
          {...dialog("Отсутствие", () => setAbsenceModalMember(null))}
          className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl p-4 space-y-3 modal-enter">
            <div className="flex items-center justify-between border-b dark:border-slate-800 pb-2">
              <div className="text-sm font-extrabold">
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
                Отсутствие • {absenceModalMember.fullName}
              </div>
              <button
                onClick={() => setAbsenceModalMember(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">
                  С
                </label>
                <input
                  type="date"
                  value={absenceForm.from}
                  onChange={(e) =>
                    setAbsenceForm({ ...absenceForm, from: e.target.value })
                  }
                  className="w-full px-2 py-1 border rounded-lg text-xs dark:bg-slate-800 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">
                  По
                </label>
                <input
                  type="date"
                  value={absenceForm.to}
                  onChange={(e) =>
                    setAbsenceForm({ ...absenceForm, to: e.target.value })
                  }
                  className="w-full px-2 py-1 border rounded-lg text-xs dark:bg-slate-800 dark:border-slate-700"
                />
              </div>
            </div>
            <input
              type="text"
              placeholder="Причина (необязательно)"
              value={absenceForm.reason}
              onChange={(e) =>
                setAbsenceForm({ ...absenceForm, reason: e.target.value })
              }
              className="w-full px-3 py-2 border rounded-xl text-xs dark:bg-slate-800 dark:border-slate-700"
            />
            <button
              onClick={addAbsence}
              className="w-full py-2 bg-rose-600 text-white text-xs font-bold rounded-xl"
            >
              Добавить
            </button>
          </div>
        </div>
      )}
      {/* МОДАЛКА ПЕРЕСЧЕТА ДИАПАЗОНА */}
      {recalcModalOpen && (
        <div
          {...dialog("Пересчёт", () => setRecalcModalOpen(false))}
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 modal-enter"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-5 space-y-3 border dark:border-slate-800 shadow-2xl">
            <h3 className="text-base font-extrabold">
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
                <path d="M4 10A8 8 0 0 1 19 8L21 10M21 5V10H16M20 14A8 8 0 0 1 5 16L3 14M3 19V14H8" />
              </svg>{" "}
              Пересчитать диапазон
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">
                  От
                </label>
                <input
                  type="date"
                  value={recalcRange.from}
                  onChange={(e) =>
                    setRecalcRange({ ...recalcRange, from: e.target.value })
                  }
                  className="w-full px-2 py-1 border rounded-lg text-xs dark:bg-slate-800 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">
                  До
                </label>
                <input
                  type="date"
                  value={recalcRange.to}
                  onChange={(e) =>
                    setRecalcRange({ ...recalcRange, to: e.target.value })
                  }
                  className="w-full px-2 py-1 border rounded-lg text-xs dark:bg-slate-800 dark:border-slate-700"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500 mt-2">Выберите режим:</p>
            <div className="space-y-2 mt-1">
              <button
                onClick={() => setRecalcConfirm({ resetAll: false })}
                className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 text-white text-xs font-extrabold text-left"
              >
                ✅ Заполнить пустые
                <span className="block text-[10px] font-normal text-indigo-100 mt-0.5">
                  Существующие назначения остаются
                </span>
              </button>
              <button
                onClick={() => setRecalcConfirm({ resetAll: true })}
                className="w-full py-2.5 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900 text-xs font-extrabold text-left"
              >
                Пересчитать автоматические назначения
                <small>
                  Ручные, штрафные и закреплённые останутся на месте.
                </small>
              </button>
              <button
                onClick={() => setRecalcModalOpen(false)}
                className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}
      {recalcConfirm && (
        <div
          {...dialog("Подтвердить расчёт", () => setRecalcConfirm(null))}
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 modal-enter"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-5 space-y-3 border dark:border-slate-800 shadow-2xl">
            <h3 className="font-bold">Проверить настройки</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Диапазон: <b>{formatRuDate(recalcRange.from)}</b> …{" "}
              <b>{formatRuDate(recalcRange.to)}</b>.<br />
              <br />
              Режим:{" "}
              {recalcConfirm.resetAll
                ? "только автоматические"
                : "дозаполнение пустых слотов"}
              .
            </p>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <button
                onClick={() => setRecalcConfirm(null)}
                className="py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
              >
                Отмена
              </button>
              <button
                onClick={() =>
                  executeRecalculateRange(
                    recalcRange.from,
                    recalcRange.to,
                    recalcConfirm.resetAll,
                  )
                }
                className="py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
              >
                Предпросмотр
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ГЛОБАЛЬНЫЙ ДИАЛОГ ПОДТВЕРЖДЕНИЯ С КАСКАДОМ */}
      {confirmDialog && (
        <div
          {...dialog("Подтверждение", () => setConfirmDialog(null))}
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 modal-enter"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-5 space-y-4 border dark:border-slate-800 shadow-2xl">
            <h3 className="text-base font-extrabold">{confirmDialog.title}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
              {confirmDialog.message}
            </p>

            {confirmDialog.buttons ? (
              <div className="grid grid-cols-2 gap-2">
                {confirmDialog.buttons.map((b, i) => (
                  <button key={i} onClick={b.onClick} className={b.className}>
                    {b.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setConfirmDialog(null)}
                  className="py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                >
                  Отмена
                </button>
                <button
                  onClick={confirmDialog.onConfirm}
                  className="py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
                >
                  {confirmDialog.confirmLabel}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {/* БАТАРЕЯ */}
      {isUserAdmin && batteryModalDate && (
        <div
          {...dialog("Наряд по батарее", () => setBatteryModalDate(null))}
          className="fixed inset-0 z-40 bg-black/50 flex items-end justify-center"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl p-4 space-y-3 max-h-[82vh] flex flex-col modal-enter">
            <div className="flex items-center justify-between border-b dark:border-slate-800 pb-2">
              <div className="text-sm font-extrabold">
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
                {formatRuDate(batteryModalDate)} (
                {schedules[batteryModalDate]?.batteryDutyIds?.length || 0})
              </div>
              <button
                onClick={() => setBatteryModalDate(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border dark:border-slate-800 rounded-xl">
              {members.map((m) => {
                const checked = (
                  schedules[batteryModalDate]?.batteryDutyIds || []
                ).includes(m.id);
                const absent = inAbsence(m, batteryModalDate);
                return (
                  <div
                    key={m.id}
                    onClick={() =>
                      toggleBatteryDutyMember(batteryModalDate, m.id)
                    }
                    className={`p-2.5 flex items-center justify-between cursor-pointer ${checked ? "bg-amber-50 dark:bg-amber-950/40" : ""}`}
                  >
                    <span
                      className={`text-xs font-bold ${absent ? "text-slate-400" : ""}`}
                    >
                      {m.fullName} ({m.squad} отд.) {absent && "🚫"}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${checked ? "bg-amber-500 text-white" : "bg-slate-100 dark:bg-slate-800"}`}
                    >
                      {checked ? "✓" : "Выбрать"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* НАЗНАЧЕНИЕ */}
      {isUserAdmin && modalSlot && (
        <div
          {...dialog("Назначение", () => setModalSlot(null))}
          className="fixed inset-0 z-40 bg-black/50 flex items-end justify-center"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl p-4 space-y-3 max-h-[85vh] flex flex-col modal-enter">
            <div className="flex items-center justify-between border-b dark:border-slate-800 pb-2">
              <div className="text-sm font-extrabold">
                {modalSlot.slot.title} • {formatRuDate(modalSlot.date)}
              </div>
              <button
                onClick={() => setModalSlot(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              <button
                onClick={(e) =>
                  replaceWithBestCandidate(modalSlot.date, modalSlot.slot, e)
                }
                className="w-full py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl"
              >
                ⭐ Лучший
              </button>
              <button
                disabled={!modalSlot.slot.memberId}
                onClick={(e) =>
                  replaceWithRandomLeastLoaded(
                    modalSlot.date,
                    modalSlot.slot,
                    e,
                  )
                }
                className="w-full py-2 bg-indigo-600 disabled:opacity-50 text-white text-xs font-bold rounded-xl"
              >
                Следующий в очереди
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                onClick={() => setAssignMode("REGULAR")}
                className={`py-1.5 rounded-lg text-[11px] font-bold ${assignMode === "REGULAR" ? "bg-white dark:bg-slate-900 text-indigo-600" : "text-slate-500"}`}
              >
                Очередь
              </button>
              <button
                onClick={() => setAssignMode("PENALTY")}
                className={`py-1.5 rounded-lg text-[11px] font-bold ${assignMode === "PENALTY" ? "bg-rose-600 text-white" : "text-slate-500"}`}
              >
                Штраф
              </button>
            </div>
            <div className="overflow-y-auto border dark:border-slate-800 rounded-xl flex-1">
              {(() => {
                const day = schedules[modalSlot.date] || {
                  batteryDutyIds: [],
                  slots: [],
                };
                const busy = new Set([
                  ...(day.batteryDutyIds || []),
                  ...(day.slots || [])
                    .filter((s) => s.id !== modalSlot.slot.id)
                    .map((s) => s.memberId)
                    .filter(Boolean),
                ]);
                const ranked = candidates(
                  schedules,
                  modalSlot.date,
                  modalSlot.slot.title,
                  members,
                  busy,
                  assignMode === "PENALTY",
                );
                const active = ranked.filter((m) => m.adj === ranked[0].adj);
                const recommended = active.slice(0, 5),
                  freeToday = active.slice(5);
                const others = members.filter(
                  (m) => !active.some((x) => x.id === m.id),
                );

                const renderRow = (m, group) => {
                  const warns = getAssignmentWarnings(modalSlot.date, m.id);
                  return (
                    <div
                      key={`${group}_${m.id}`}
                      className="p-2.5 flex items-center justify-between border-b dark:border-slate-800 last:border-0"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold">
                          {m.fullName} ({m.squad} отд.)
                        </div>
                        <small>
                          {group === "other"
                            ? warns.length
                              ? ""
                              : "Смежная смена или лимит недели"
                            : "За 30 дней · " + m.total30}
                        </small>
                        {warns.length > 0 && (
                          <div className="text-[10px] text-rose-600 mt-0.5">
                            ⚠ {warns.join(" • ")}
                          </div>
                        )}
                      </div>
                      <button
                        disabled={!active.some((x) => x.id === m.id)}
                        style={{
                          opacity: active.some((x) => x.id === m.id) ? 1 : 0.3,
                        }}
                        onClick={() => handleAssignMember(m.id)}
                        className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-xl ml-2"
                      >
                        →
                      </button>
                    </div>
                  );
                };

                return (
                  <>
                    {recommended.length > 0 && (
                      <div>
                        <div className="px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-[10px] font-extrabold uppercase text-emerald-700">
                          ⭐ Рекомендованные
                        </div>
                        {recommended.map((m) => renderRow(m, "rec"))}
                      </div>
                    )}
                    {freeToday.length > 0 && (
                      <div>
                        <div className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 text-[10px] font-extrabold uppercase text-slate-500">
                          Свободные
                        </div>
                        {freeToday.map((m) => renderRow(m, "free"))}
                      </div>
                    )}
                    {others.length > 0 && (
                      <div>
                        <div className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 text-[10px] font-extrabold uppercase text-slate-500">
                          Остальные
                        </div>
                        {others.map((m) => renderRow(m, "other"))}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      {/* ДОБАВЛЕНИЕ СЛОТА */}
      {isUserAdmin && addSlotDate && (
        <div
          {...dialog("Новая задача", () => setAddSlotDate(null))}
          className="fixed inset-0 z-40 bg-black/50 flex items-end justify-center"
        >
          <form
            onSubmit={handleAddCustomSlotToDay}
            className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl p-4 space-y-3 modal-enter"
          >
            <div className="flex items-center justify-between border-b dark:border-slate-800 pb-2">
              <div className="text-sm font-extrabold">
                + Задача • {formatRuDate(addSlotDate)}
              </div>
              <button
                type="button"
                onClick={() => setAddSlotDate(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold"
              >
                ✕
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Название"
              value={customSlotTitle}
              onChange={(e) => setCustomSlotTitle(e.target.value)}
              className="w-full px-3 py-2 border dark:border-slate-700 rounded-xl text-xs dark:bg-slate-800"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-xl"
            >
              Добавить
            </button>
          </form>
        </div>
      )}
      {plan && isUserAdmin && (
        <div className="shade">
          <section className="sheet" role="dialog" aria-label="Предпросмотр">
            <h2>Предпросмотр</h2>
            <p>
              {plan.title} · {formatRuDate(plan.start)} —{" "}
              {formatRuDate(plan.end)}
            </p>
            <Moves plan={plan} getMember={getMember} />
            <div className="scorecard">
              <strong>
                Разница в сменах　{plan.before} → {plan.after}
              </strong>
              <small>
                За выбранный период среди тех, кто в строю. Штрафные не учтены.
              </small>
              <p>
                Изменений <Count n={plan.changes.length} /> · Свободно{" "}
                <Count n={plan.open} />
              </p>
            </div>
            {plan.alternatives && (
              <div className="suite compact">
                <small>Варианты · разница в сменах</small>
                {["Баланс", "Сдвиг очереди", "Разные задачи"].map((x, i) => (
                  <button
                    key={x}
                    aria-pressed={i === plan.alternatives.index}
                    onClick={() =>
                      props.revision.current === plan.alternatives.rev
                        ? plan.alternatives.select(i)
                        : props.showToast(
                            "Данные изменились. Повторите расчёт.",
                          )
                    }
                  >
                    {x} · {plan.alternatives.stats[i]}
                  </button>
                ))}
              </div>
            )}
            {plan.blocks.length > 0 && (
              <div className="danger">
                Сначала устраните конфликты
                {plan.blocks.map((s, i) => (
                  <p key={i}>{s}</p>
                ))}
              </div>
            )}
            {plan.alerts.length > 0 && (
              <details open={plan.alerts.length <= 3} className="notice">
                <summary>Предупреждения · {plan.alerts.length}</summary>
                {plan.alerts.map((s, i) => (
                  <p key={i}>{s}</p>
                ))}
              </details>
            )}
            <details>
              <summary>Нагрузка по людям</summary>
              {plan.rows.map(({ m, a, b }) => (
                <p key={m.id}>
                  {m.fullName} · {a} → {b}
                </p>
              ))}
            </details>
            <h3>Изменения по дням</h3>
            {plan.changes.map(({ d, t, text, why }, i) => (
              <article key={i}>
                <small>
                  {formatRuDate(d)} · {t}
                </small>
                <strong>{text}</strong>
                {why && <small>{why}</small>}
              </article>
            ))}
            {!plan.changes.length && <p>Назначения не меняются</p>}
            <footer>
              <button onClick={() => setPlan(null)}>Отмена</button>
              <button
                className="pill"
                disabled={
                  !!plan.blocks.length || !plan.changes.length || waiting
                }
                onClick={savePlan}
              >
                Применить
              </button>
            </footer>
          </section>
        </div>
      )}
      {detail && (
        <div className="shade">
          <section role="dialog" className="sheet">
            <h2>Почему выбран</h2>
            <p>{detail}</p>
            <button className="pill" onClick={() => explain(null)}>
              Закрыть
            </button>
          </section>
        </div>
      )}
    </>
  );
}
