import React from "react";
export default function Calendar(props) {
  const {
    SQUAD_BADGE,
    addDaysISO,
    askConfirmClearDay,
    askConfirmDeleteSlot,
    changeMonth,
    clearSlotAssignment,
    copyDayStructure,
    currentMonthInfo,
    dayFilterMode,
    explain,
    fillEmptyDaysInMonth,
    formatRuDate,
    getMember,
    goToToday,
    haptic,
    inAbsence,
    isUserAdmin,
    members,
    protectRestDay,
    replaceWithBestCandidate,
    replaceWithRandomLeastLoaded,
    schedules,
    selectedDayISO,
    setAddSlotDate,
    setAssignMode,
    setBatteryModalDate,
    setDayFilterMode,
    setModalSlot,
    setNoteModalDate,
    setNoteText,
    setQuickViewDate,
    setRecalcModalOpen,
    setRecalcRange,
    setSelectedDayISO,
    setShowOnlyUnassigned,
    showOnlyUnassigned,
    todayISO,
    visibleDays,
    warnFor,
  } = props;
  return (
    <>
      <div className="p-3 space-y-3">
        {" "}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 shadow-xs border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-1">
            <button
              aria-label="Предыдущий месяц"
              onClick={() => changeMonth(-1)}
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold"
            >
              ◀
            </button>
            <div className="text-center">
              <div className="text-sm font-extrabold uppercase tracking-wide capitalize text-indigo-700 dark:text-indigo-400">
                {currentMonthInfo.monthTitle}
              </div>
              <button
                onClick={goToToday}
                className="text-[10px] font-bold text-slate-500 underline mt-0.5"
              >
                Сегодня
              </button>
            </div>
            <button
              aria-label="Следующий месяц"
              onClick={() => changeMonth(1)}
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold"
            >
              ▶
            </button>
          </div>

          <div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-extrabold uppercase text-slate-400 mb-1">
              <div>Пн</div>
              <div>Вт</div>
              <div>Ср</div>
              <div>Чт</div>
              <div>Пт</div>
              <div>Сб</div>
              <div>Вс</div>
            </div>
            <div className="calendarGrid grid grid-cols-7 gap-1">
              {currentMonthInfo.cells.map((cell, idx) => {
                if (!cell)
                  return (
                    <div
                      key={idx}
                      className="h-12 rounded-xl bg-slate-50/50 dark:bg-slate-900/30"
                    />
                  );
                const dayData = schedules[cell.iso];
                const totalSlots = dayData?.slots?.length || 0;
                const assignedCount =
                  dayData?.slots?.filter((s) => s.memberId).length || 0;
                const hasHoles = totalSlots > 0 && assignedCount < totalSlots;
                const hasBat = (dayData?.batteryDutyIds?.length || 0) > 0;
                const hasNote = !!dayData?.note;
                const isToday = cell.iso === todayISO;
                const isSelected =
                  cell.iso === selectedDayISO && dayFilterMode === "SINGLE_DAY";
                const isPast = cell.iso < todayISO;
                const hasAbsence = members.some((m) => inAbsence(m, cell.iso));
                return (
                  <button
                    key={cell.iso}
                    style={
                      /** @type {React.CSSProperties} */ ({
                        "--week": Math.floor(idx / 7),
                      })
                    }
                    aria-current={isToday ? "date" : undefined}
                    aria-label={formatRuDate(cell.iso)}
                    onClick={() => {
                      haptic("light");
                      setQuickViewDate(cell.iso);
                      setSelectedDayISO(cell.iso);
                    }}
                    className={`${idx % 7 > 4 ? "weekend" : ""} h-12 rounded-xl border p-1 flex flex-col items-center justify-between transition relative ${hasHoles ? "dot-hole" : ""} ${
                      isSelected
                        ? "border-2 border-indigo-600 bg-indigo-50 dark:bg-indigo-950"
                        : isToday
                          ? "border-2 border-amber-500 bg-amber-50/60 dark:bg-amber-950/50"
                          : isPast
                            ? "border-slate-200 bg-slate-50 opacity-85 dark:border-slate-800 dark:bg-slate-800/40"
                            : "border-slate-200 bg-white dark:bg-slate-800/80 dark:border-slate-800"
                    }`}
                  >
                    <div className="flex items-center gap-0.5 text-xs">
                      <span
                        className={`font-extrabold ${isToday ? "text-amber-700 dark:text-amber-300" : ""}`}
                      >
                        {cell.dayNum}
                      </span>
                      {hasBat && (
                        <span className="text-[9px]">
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
                          </svg>
                        </span>
                      )}
                      {hasNote && (
                        <span className="text-[9px]">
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
                          </svg>
                        </span>
                      )}
                      {hasAbsence && (
                        <span className="text-[9px]">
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
                          </svg>
                        </span>
                      )}
                    </div>
                    {totalSlots > 0 ? (
                      <span
                        className={`text-[9px] font-bold px-1 rounded ${
                          hasHoles
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                            : isPast
                              ? "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                              : "bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300"
                        }`}
                      >
                        {hasHoles
                          ? `${assignedCount}/${totalSlots}`
                          : `${assignedCount} см.`}
                      </span>
                    ) : (
                      <span className="text-[9px] text-slate-400">—</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              onClick={() => setDayFilterMode("ALL_MONTH")}
              className={`py-1.5 rounded-lg text-xs font-bold ${dayFilterMode === "ALL_MONTH" ? "bg-white dark:bg-slate-900 text-indigo-600" : "text-slate-500"}`}
            >
              📋 Весь месяц
            </button>
            <button
              onClick={() => setDayFilterMode("SINGLE_DAY")}
              className={`py-1.5 rounded-lg text-xs font-bold ${dayFilterMode === "SINGLE_DAY" ? "bg-white dark:bg-slate-900 text-indigo-600" : "text-slate-500"}`}
            >
              🔍 {formatRuDate(selectedDayISO)}
            </button>
          </div>

          {isUserAdmin && (
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showOnlyUnassigned}
                onChange={(e) => setShowOnlyUnassigned(e.target.checked)}
                className="w-4 h-4"
              />
              Только свободные задачи
            </label>
          )}

          {isUserAdmin && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                onClick={fillEmptyDaysInMonth}
                className="flex-1 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl"
              >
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
                  <path d="M14 2L4 14H11L10 22L20 9H13Z" />
                </svg>{" "}
                Заполнить пустые
              </button>
              <button
                onClick={() => {
                  setRecalcModalOpen(true);
                  setRecalcRange({
                    from: currentMonthInfo.firstDateISO,
                    to: currentMonthInfo.lastDateISO,
                  });
                }}
                className="px-3 py-2 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold rounded-xl"
              >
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
                Пересчет
              </button>
            </div>
          )}
        </div>
        {visibleDays.map((day) => {
          const batteryIds = day.batteryDutyIds || [];
          const prevDayBatteryIds =
            schedules[addDaysISO(day.date, -1)]?.batteryDutyIds || [];
          const isToday = day.date === todayISO;
          const isPast = day.date < todayISO;
          const slotsToShow = (day.slots || []).filter(
            (s) => !showOnlyUnassigned || !s.memberId,
          );
          const hasAbsenceToday = members.filter((m) => inAbsence(m, day.date));
          return (
            <div
              id={`day-card-${day.date}`}
              key={day.date}
              className={`rounded-2xl border p-3.5 shadow-xs space-y-2.5 transition-all duration-200 ${
                isToday
                  ? "bg-white dark:bg-slate-900 border-2 border-amber-500"
                  : isPast
                    ? "bg-slate-50/90 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 flex-wrap gap-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-extrabold capitalize">
                    {formatRuDate(day.date)}
                  </span>
                  {isToday && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-slate-950">
                      СЕГОДНЯ
                    </span>
                  )}
                  {isPast && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      Архив
                    </span>
                  )}
                </div>
                {isUserAdmin && (
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      onClick={() => {
                        setNoteModalDate(day.date);
                        setNoteText(day.note || "");
                      }}
                      className="text-[10px] font-bold px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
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
                      </svg>
                    </button>
                    <button
                      onClick={() => copyDayStructure(day.date)}
                      className="text-[10px] font-bold px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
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
                      </svg>
                    </button>
                    <button
                      onClick={() => setBatteryModalDate(day.date)}
                      className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800"
                    >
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
                      </svg>
                    </button>
                    <button
                      onClick={() => setAddSlotDate(day.date)}
                      className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800"
                    >
                      +
                    </button>
                    {(day.slots?.length > 0 || batteryIds.length > 0) && (
                      <button
                        onClick={() => askConfirmClearDay(day.date)}
                        className="text-[10px] font-bold px-2 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800"
                      >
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
                          <path d="M3 6H21M9 3H15M6 6L7 21H17L18 6M10 10V17M14 10V17" />
                        </svg>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {day.note && (
                <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                  📝 {day.note}
                </div>
              )}

              {hasAbsenceToday.length > 0 && (
                <div className="p-2 rounded-lg bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200 text-[11px]">
                  🚫 <b>Отсутствуют:</b>{" "}
                  {hasAbsenceToday.map((m) => m.fullName).join(", ")}
                </div>
              )}

              {(batteryIds.length > 0 ||
                (protectRestDay && prevDayBatteryIds.length > 0)) && (
                <div className="p-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs space-y-1">
                  {batteryIds.length > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-900 dark:text-amber-300">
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
                        Наряд:
                      </span>
                      <span className="font-extrabold text-amber-950 dark:text-amber-200">
                        {batteryIds
                          .map((id) => getMember(id)?.fullName)
                          .join(", ")}
                      </span>
                    </div>
                  )}
                  {protectRestDay && prevDayBatteryIds.length > 0 && (
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>💤 Отдых после наряда:</span>
                      <span className="font-semibold">
                        {prevDayBatteryIds
                          .map((id) => getMember(id)?.fullName)
                          .join(", ")}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {slotsToShow.length === 0 ? (
                <div className="text-center py-3 text-xs text-slate-400">
                  Нет задач
                </div>
              ) : (
                <div className="space-y-2">
                  {slotsToShow.map((slot) => {
                    const m = getMember(slot.memberId);
                    const badge = slot.isPenalty
                      ? {
                          label: "Штраф",
                          cls: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
                        }
                      : slot.locked
                        ? {
                            label: "Закреплено",
                            cls: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
                          }
                        : {
                            label: "Авто",
                            cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
                          };
                    return (
                      <div
                        key={slot.id}
                        onClick={() => {
                          if (!isUserAdmin) return;
                          setAssignMode(slot.isPenalty ? "PENALTY" : "REGULAR");
                          setModalSlot({ date: day.date, slot });
                        }}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all duration-150 ${isUserAdmin ? "active:scale-[0.99] cursor-pointer" : ""} ${
                          slot.isPenalty
                            ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800"
                            : slot.locked
                              ? "bg-amber-50/60 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800"
                              : "bg-slate-50/90 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-extrabold uppercase text-indigo-700 dark:text-indigo-400">
                              {slot.title}
                            </span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span
                              data-flight={
                                m ? day.date + "-" + m.id : undefined
                              }
                              className="text-sm font-bold truncate"
                            >
                              {m ? m.fullName : "Не назначен"}
                            </span>
                            {m && (
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${SQUAD_BADGE[m.squad]}`}
                              >
                                {m.squad}
                              </span>
                            )}
                          </div>
                          {slot.unassignedReason && (
                            <div className="text-[10px] text-rose-600 mt-1 font-semibold">
                              ⚠ {slot.unassignedReason}
                            </div>
                          )}
                          {warnFor(schedules, day.date, slot) && (
                            <small className="notice">Второй день подряд</small>
                          )}
                          {slot.reason && m && (
                            <button
                              className="why"
                              onClick={(e) => {
                                e.stopPropagation();
                                explain(slot.reason);
                              }}
                            >
                              Почему выбран
                            </button>
                          )}
                        </div>
                        {isUserAdmin && (
                          <div className="flex items-center gap-1 shrink-0">
                            {slot.memberId && (
                              <button
                                onClick={(e) =>
                                  clearSlotAssignment(day.date, slot, e)
                                }
                                className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-700 border dark:border-slate-600 text-xs"
                              >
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
                                  <path d="M20 3L12 11M10 9L15 14L11 21H3V14Z" />
                                </svg>
                              </button>
                            )}
                            <button
                              onClick={(e) =>
                                replaceWithBestCandidate(day.date, slot, e)
                              }
                              className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-700 border dark:border-slate-600 text-emerald-600 text-xs"
                            >
                              ⭐
                            </button>
                            <button
                              onClick={(e) =>
                                replaceWithRandomLeastLoaded(day.date, slot, e)
                              }
                              className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-700 border dark:border-slate-600 text-indigo-600 text-xs"
                            >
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
                                <path d="M3 3H21V21H3ZM7 7H8M16 17H17M12 12H12.5" />
                              </svg>
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                askConfirmDeleteSlot(day.date, slot);
                              }}
                              className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-700 border dark:border-slate-600 text-rose-500 text-xs"
                            >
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
                                <path d="M3 6H21M9 3H15M6 6L7 21H17L18 6M10 10V17M14 10V17" />
                              </svg>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
