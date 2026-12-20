import { conflicts } from "./conflicts";
import { changeEntry } from "./planData";
import { useSync } from "./useSync";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { respond } from "../supabase/functions/_shared/team.mjs";
import {
  restriction,
  distribution,
  countDay,
  validateSchedule,
} from "./distribution";
import {
  tg,
  haptic,
  INITIAL_MEMBERS,
  currentTelegramId,
  unlockAdminAccess,
} from "./connection";
import { example } from "./example";
import { readJSON, storage as localStorage } from "./storage";
import { toISO, addDaysISO, daysDiff, formatRuDate, inAbsence } from "./dates";
const INITIAL_TEMPLATES = [
  { id: "t_duty", title: "Дежурный по классу", count: 1 },
  { id: "t_clean", title: "Уборка класса", count: 2 },
];

const STATUS_INFO = {
  ACTIVE: {
    label: "В строю",
    color:
      "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800",
  },
  SICK: {
    label: "Больничный",
    color:
      "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800",
  },
  LEAVE: {
    label: "Отпуск",
    color:
      "bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  },
};
const SQUAD_BADGE = {
  1: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  2: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300",
  3: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
};

function HighlightText({ text, query }) {
  if (!query || !query.trim()) return <span>{text}</span>;
  const q = query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${q})`, "gi"));
  return (
    <span>
      {parts.map((part, i) =>
        part.toLowerCase() === query.trim().toLowerCase() ? (
          <mark
            key={i}
            className="bg-amber-300 text-slate-950 rounded px-0.5 font-extrabold"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </span>
  );
}
export function useDuty(initialAccess = null) {
  const [todayISO, setToday] = useState(() => toISO(new Date()));
  useEffect(() => {
    const run = () => setToday(toISO(new Date()));
    const timer = setInterval(run, 30000);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", run);
    };
  }, []);
  const tomorrowISO = useMemo(() => addDaysISO(todayISO, 1), [todayISO]);

  const [hub, setHub] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("dutyHub") || "null") ??
        (DEMO
          ? {
              rules: {
                hours: {
                  "Дежурный по классу": { start: "12:00", end: "14:00" },
                  "Уборка класса": { start: "14:00", end: "15:00" },
                  Расположение: { start: "16:00", end: "18:00" },
                },
              },
            }
          : {})
      );
    } catch {
      return {};
    }
  });
  const [tab, setTab] = useState("TODAY");
  const [theme, setTheme] = useState(
    () =>
      localStorage.dutyPalette ||
      (localStorage.duty_theme_blue === "1"
        ? localStorage.dutyOled === "1"
          ? "AMOLED"
          : "Midnight"
        : "Arctic"),
  );
  const darkMode = theme === "Midnight" || theme === "AMOLED";
  const oled = theme === "AMOLED";
  const [toast, setToast] = useState(null);
  const [cloudStatus, setCloudStatus] = useState("⏳ Синхронизация...");
  const [waiting, setWaiting] = useState(true);
  const [loaded, setLoaded] = useState(DEMO);
  const [offline, setOffline] = useState(false);
  const [pendingSync, setPendingSync] = useState(false);

  const [calendarMonthISO, setCalendarMonthISO] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [selectedDayISO, setSelectedDayISO] = useState(() => toISO(new Date()));
  const [planDate, setPlanDate] = useState(todayISO);
  function openPlanner(date) {
    setPlanDate(date);
    setQuickViewDate(null);
    setTab("PLANNER");
  }
  const [dayFilterMode, setDayFilterMode] = useState("ALL_MONTH");
  const [showOnlyUnassigned, setShowOnlyUnassigned] = useState(false);
  const [quickViewDate, setQuickViewDate] = useState(null);

  const [members, setMembers] = useState(() => {
    const s =
      localStorage.getItem("bat_v12_members") ||
      localStorage.getItem("bat_v11_members");
    return readJSON(s, INITIAL_MEMBERS);
  });
  const [taskTemplates, setTaskTemplates] = useState(() => {
    const s =
      localStorage.getItem("bat_v12_templates") ||
      localStorage.getItem("bat_v11_templates");
    return readJSON(s, INITIAL_TEMPLATES);
  });
  const [schedules, setSchedules] = useState(() => {
    const s =
      localStorage.getItem("bat_v12_schedules") ||
      localStorage.getItem("bat_v11_schedules");
    return readJSON(s, DEMO ? example(todayISO, INITIAL_MEMBERS) : {});
  });
  const protectRestDay = true;

  const [localMax, setLocalMax] = useState(() =>
    Number(localStorage.getItem("bat_v12_maxweek") || 0),
  );
  const maxShiftsPerWeek = hub.rules?.weekly ?? localMax;
  function setMaxShiftsPerWeek(n) {
    if (!DEMO && !profile?.role) {
      setLocalMax(n);
      localStorage.setItem("bat_v12_maxweek", String(n));
      showToast("Лимит сохранён на этом устройстве");
      return;
    }
    commit("Лимит смен сохранён", {
      hub: { ...hub, rules: { ...hub.rules, weekly: n } },
    });
  }
  const [logs, setLogs] = useState(() => {
    const s =
      localStorage.getItem("bat_v12_logs") ||
      localStorage.getItem("bat_v11_logs");
    return readJSON(s, []);
  });
  const [backups, setBackups] = useState(() => {
    const s =
      localStorage.getItem("bat_v12_backups") ||
      localStorage.getItem("bat_v11_backups");
    return readJSON(s, []);
  });

  const [lastUndo, setLastUndo] = useState(null);

  const [statSquadFilter, setStatSquadFilter] = useState(0);
  const [statTaskFilter, setStatTaskFilter] = useState("ALL");
  const [statDateScope, setStatDateScope] = useState("ALL");
  const [statCustomFrom, setStatCustomFrom] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [statCustomTo, setStatCustomTo] = useState(() => toISO(new Date()));
  const [statSearch, setStatSearch] = useState("");
  const [statSortBy, setStatSortBy] = useState("TOTAL_DESC");

  const [confirmDialog, setConfirmDialog] = useState(null);
  const [recalcModalOpen, setRecalcModalOpen] = useState(false);
  const [recalcRange, setRecalcRange] = useState({ from: "", to: "" });
  const [recalcConfirm, setRecalcConfirm] = useState(null);
  const [modalSlot, setModalSlot] = useState(null);
  const [assignMode, setAssignMode] = useState("REGULAR");
  const [batteryModalDate, setBatteryModalDate] = useState(null);
  const [addSlotDate, setAddSlotDate] = useState(null);
  const [customSlotTitle, setCustomSlotTitle] = useState("");
  const [testResults, setTestResults] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [noteModalDate, showNote] = useState(null);
  const originalNote = useRef(null);
  function setNoteModalDate(d) {
    originalNote.current = schedules[d]?.note || "";
    showNote(d);
  }
  const [noteText, setNoteText] = useState("");
  const [copyModalDate, setCopyModalDate] = useState(null);
  const [copyRange, setCopyRange] = useState({ from: "", to: "" });
  const [absenceModalMember, setAbsenceModalMember] = useState(null);
  const [absenceForm, setAbsenceForm] = useState({
    from: "",
    to: "",
    reason: "",
  });
  const [backupFilter, setBackupFilter] = useState("ALL");

  const [newTplTitle, setNewTplTitle] = useState("");
  const [newTplCount, setNewTplCount] = useState(1);

  useEffect(() => {
    window.DutyNative?.darkBars?.(darkMode);
    localStorage.dutyPalette = theme;
    /** @type {HTMLMetaElement} */ (
      document.querySelector("meta[name=theme-color]")
    ).content = {
      Arctic: "#e6f3ff",
      Midnight: "#151933",
      Tactical: "#e9e7d6",
      AMOLED: "#000000",
    }[theme];
  }, [theme]);
  useEffect(
    () =>
      void (
        !DEMO &&
        localStorage.setItem("bat_v12_members", JSON.stringify(members))
      ),
    [members],
  );
  useEffect(
    () =>
      void localStorage.setItem(
        "bat_v12_templates",
        JSON.stringify(taskTemplates),
      ),
    [taskTemplates],
  );
  useEffect(
    () =>
      void (
        !DEMO &&
        localStorage.setItem("bat_v12_schedules", JSON.stringify(schedules))
      ),
    [schedules],
  );
  useEffect(
    () => void localStorage.setItem("bat_v12_logs", JSON.stringify(logs)),
    [logs],
  );
  useEffect(
    () =>
      void (
        !DEMO &&
        localStorage.setItem("bat_v12_backups", JSON.stringify(backups))
      ),
    [backups],
  );

  useEffect(
    () =>
      void localStorage.setItem("bat_v12_maxweek", String(maxShiftsPerWeek)),
    [maxShiftsPerWeek],
  );

  useEffect(() => {
    const anyModal =
      Boolean(confirmDialog) ||
      recalcModalOpen ||
      Boolean(modalSlot) ||
      Boolean(batteryModalDate) ||
      Boolean(addSlotDate) ||
      searchOpen ||
      Boolean(noteModalDate) ||
      Boolean(copyModalDate) ||
      Boolean(absenceModalMember) ||
      Boolean(recalcConfirm) ||
      Boolean(quickViewDate);
    document.body.style.overflow = anyModal ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [
    confirmDialog,
    recalcModalOpen,
    modalSlot,
    batteryModalDate,
    addSlotDate,
    searchOpen,
    noteModalDate,
    copyModalDate,
    absenceModalMember,
    recalcConfirm,
    quickViewDate,
  ]);

  const toastTimer = useRef(null);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  const showToast = (msg, withUndo = false) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(
      () => setToast(null),
      withUndo ? 6000 : 3200,
    );
  };
  const getMember = (id, list = members) => list.find((m) => m.id === id);
  const getName = (id, list = members) => {
    const m = getMember(id, list);
    return m ? `${m.fullName} (${m.squad} отд.)` : "Не назначен";
  };

  const currentMonthInfo = useMemo(() => {
    const [y, m] = calendarMonthISO.split("-").map(Number);
    const firstDay = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;
    const datesList = [];
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      datesList.push(iso);
      cells.push({ dayNum: d, iso });
    }
    const monthTitle = firstDay.toLocaleDateString("ru-RU", {
      month: "long",
      year: "numeric",
    });
    return {
      year: y,
      month: m,
      firstDateISO: datesList[0],
      lastDateISO: datesList[datesList.length - 1],
      daysInMonth,
      datesList,
      cells,
      monthTitle,
    };
  }, [calendarMonthISO]);

  const monthHoleCount = useMemo(() => {
    let count = 0;
    currentMonthInfo.datesList.forEach((iso) => {
      const day = schedules[iso];
      if (day?.slots?.some((s) => !s.memberId)) count++;
    });
    return count;
  }, [schedules, currentMonthInfo]);

  const changeMonth = (delta) => {
    haptic("light");
    const [y, m] = calendarMonthISO.split("-").map(Number);
    const next = new Date(y, m - 1 + delta, 1);
    setCalendarMonthISO(
      `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`,
    );
    setDayFilterMode("ALL_MONTH");
  };

  const goToToday = () => {
    haptic("light");
    const now = new Date();
    const thisMonthISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    const tISO = toISO(now);
    setCalendarMonthISO(thisMonthISO);
    setSelectedDayISO(tISO);
    setDayFilterMode("ALL_MONTH");
    setTimeout(() => {
      const el = document.getElementById(`day-card-${tISO}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  };

  const jumpToMember = (memberId) => {
    setSearchOpen(false);
    const member = getMember(memberId);
    if (!member) return;
    const today = toISO(new Date());
    setShowOnlyUnassigned(false);
    setDayFilterMode("SINGLE_DAY");
    const futureDates = Object.keys(schedules)
      .sort()
      .filter(
        (d) =>
          d >= today &&
          (schedules[d]?.batteryDutyIds?.includes(memberId) ||
            schedules[d]?.slots?.some((s) => s.memberId === memberId)),
      );
    const anyDates = Object.keys(schedules)
      .sort()
      .filter(
        (d) =>
          schedules[d]?.batteryDutyIds?.includes(memberId) ||
          schedules[d]?.slots?.some((s) => s.memberId === memberId),
      );
    const target = futureDates[0] || anyDates[anyDates.length - 1];
    if (target) {
      const [y, m] = target.split("-");
      setCalendarMonthISO(`${y}-${m}-01`);
      setSelectedDayISO(target);
      setTab("SCHEDULE");
      setTimeout(() => {
        const el = document.getElementById(`day-card-${target}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
    } else {
      setTab("STATS");
      setStatSearch(member.fullName);
    }
  };

  useEffect(() => {
    if (!DEMO || backups.some((b) => b.dayKey === todayISO)) return;
    const snap = {
      id: crypto.randomUUID(),
      dayKey: todayISO,
      time: todayISO,
      type: "DAILY",
      label: "Ежедневная копия",
      schedules,
      members,
    };
    setBackups((prev) => [snap, ...prev.slice(0, 7)]);
  }, [todayISO]);
  const [demoFull, setDemoFull] = useState(false);
  useEffect(() => {
    if (DEMO)
      setDemoFull(
        !localStorage.setItem("bat_v12_members", JSON.stringify(members)) ||
          !localStorage.setItem("dutyHub", JSON.stringify(hub)) ||
          !localStorage.setItem(
            "bat_v12_schedules",
            JSON.stringify(schedules),
          ) ||
          !localStorage.setItem("bat_v12_backups", JSON.stringify(backups)),
      );
  }, [hub, schedules, backups, members]);
  // ==== СИНХРОНИЗАЦИЯ ====
  const revision = useRef(0);
  const {
    pushToCloudNow,
    pullFromCloudNow,
    isUserAdmin,
    conflict,
    discardDraft,
    exportDraft,
    profile,
    volatile,
    version,
    request,
  } = useSync({
    initialAccess,
    maxShiftsPerWeek,
    hub,
    setHub,
    members,
    taskTemplates,
    schedules,
    logs,
    backups,
    pendingSync,
    revision,
    setLastUndo,
    setMembers,
    setTaskTemplates,
    setSchedules,
    setLogs,
    setBackups,
    setCloudStatus,
    setWaiting,
    setLoaded,
    setOffline,
    setPendingSync,
  });
  const createLogAndBackup = (
    actionTitle,
    detailsText,
    createSnapshot = false,
    type = "OTHER",
  ) => {
    const timeStr = new Date().toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    const author =
      tg?.initDataUnsafe?.user?.first_name ||
      `ID:${currentTelegramId || "Админ"}`;
    const newEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      time: timeStr,
      ts: Date.now(),
      author,
      action: actionTitle,
      details: detailsText,
      type,
    };
    const nextLogs = [newEntry, ...logs.slice(0, 99)];
    setLogs(nextLogs);
    let nextBackups = backups;
    if (createSnapshot) {
      const snap = {
        id: `bk_${Date.now()}`,
        time: timeStr,
        type,
        label: `${actionTitle}: ${detailsText.slice(0, 40)}`,
        schedules: JSON.parse(JSON.stringify(schedules)),
        members: JSON.parse(JSON.stringify(members)),
      };
      nextBackups = [snap, ...backups.slice(0, 7)];
      setBackups(nextBackups);
    }
    return { nextLogs, nextBackups };
  };

  const restoreBackupSnapshot = (snap) => {
    if (!isUserAdmin) return;
    const opened = revision.current;
    setConfirmDialog({
      title: "⏪ Восстановить бэкап?",
      message: `График вернётся к состоянию от ${snap.time} («${snap.label}»).`,
      confirmLabel: "Восстановить",
      onConfirm: () => {
        if (opened !== revision.current) {
          setConfirmDialog(null);
          return showToast("Данные изменились. Повторите действие.");
        }
        const restoredHub = snap.scheduleActivity
          ? { ...hub, ...snap.scheduleActivity }
          : hub;
        setHub(restoredHub);
        setSchedules(snap.schedules);
        if (snap.members) setMembers(snap.members);
        const { nextLogs } = createLogAndBackup(
          "⏪ Откат из бэкапа",
          `Версия от ${snap.time}`,
          false,
          "RESTORE",
        );
        pushToCloudNow({
          hub: restoredHub,
          schedules: snap.schedules,
          members: snap.members || members,
          logs: nextLogs,
        });
        setConfirmDialog(null);
        showToast("⏪ График восстановлен");
      },
    });
  };

  const undoLastAction = () => {
    if (!lastUndo || !isUserAdmin) return;
    if (!confirm("Отменить последнее изменение редактора на этом устройстве?"))
      return;
    const { nextLogs } = createLogAndBackup(
      "Отмена",
      "Последнее изменение отменено",
      false,
    );
    if (lastUndo.hub) setHub(lastUndo.hub);
    setMembers(lastUndo.members);
    setTaskTemplates(lastUndo.taskTemplates);
    setSchedules(lastUndo.schedules);
    pushToCloudNow({ ...lastUndo, undo: true, logs: nextLogs });
    setLastUndo(null);
    showToast("Изменение отменено");
  };

  const monthEnd = (date) => {
    const [y, m] = date.split("-").map(Number);
    return toISO(new Date(y, m, 0));
  };
  const countFutureUnlocked = (dateStr) => {
    let count = 0;
    const endDate = monthEnd(dateStr);
    Object.keys(schedules).forEach((k) => {
      if (k > dateStr && k <= endDate) {
        const day = schedules[k];
        if (day && day.slots) {
          day.slots.forEach((s) => {
            if (s.memberId && !fixed(s)) count++;
          });
        }
      }
    });
    return count;
  };

  const executeWithCascadeCheck = (
    dateStr,
    stateUpdates,
    logTitle,
    logDetails,
    type,
    customPrompt = null,
    onComplete = null,
  ) => {
    const futureUnlockedCount = countFutureUnlocked(dateStr);
    const nextSchedules = stateUpdates.schedules;
    const rev = revision.current;
    const end = monthEnd(dateStr);
    const affected =
      Object.keys(nextSchedules)
        .filter((d) => nextSchedules[d] !== schedules[d])
        .sort()
        .pop() || dateStr;
    const fresh = () => {
      if (rev === revision.current) return true;
      setConfirmDialog(null);
      showToast("Данные изменились. Повторите действие.");
      return false;
    };

    const applyLocal = () => {
      if (fresh())
        preview(
          nextSchedules,
          dateStr,
          affected,
          logTitle,
          onComplete,
          logDetails,
          type,
        );
    };

    const applyCascade = () => {
      if (!fresh()) return;
      const first = addDaysISO(dateStr, 1);
      const result = runScheduleGenerator(
        nextSchedules,
        false,
        first,
        daysDiff(end, dateStr),
        members,
        taskTemplates,
        true,
      );
      preview(
        result.updatedSchedules,
        dateStr,
        affected > end ? affected : end,
        logTitle,
        onComplete,
        logDetails,
        type,
      );
    };

    if (futureUnlockedCount > 0) {
      setConfirmDialog({
        title: customPrompt ? customPrompt.title : "🔄 Пересчет будущих дней?",
        message: customPrompt
          ? customPrompt.message +
            `\n\nВ будущих днях есть ${futureUnlockedCount} авто-назначенных смен. Пересчитать их с учетом изменения?`
          : `В будущих днях месяца есть ${futureUnlockedCount} авто-назначенных смен. Хотите пересчитать их с учетом этого изменения?`,
        buttons: [
          {
            label: "Без пересчёта",
            onClick: applyLocal,
            className:
              "py-2.5 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold",
          },
          {
            label: "До конца месяца",
            onClick: applyCascade,
            className:
              "py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold",
          },
          {
            label: "Отмена",
            onClick: () => setConfirmDialog(null),
            className:
              "col-span-2 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold mt-1",
          },
        ],
      });
    } else {
      if (customPrompt) {
        setConfirmDialog({
          title: customPrompt.title,
          message: customPrompt.message,
          confirmLabel: customPrompt.confirmLabel || "Да",
          onConfirm: applyLocal,
        });
      } else {
        applyLocal();
      }
    }
  };

  const isRecoveringFromBatteryDuty = (
    memberId,
    dateStr,
    schedMap = schedules,
  ) => {
    if (!protectRestDay) return false;
    const prevDate = addDaysISO(dateStr, -1);
    return Boolean(schedMap[prevDate]?.batteryDutyIds?.includes(memberId));
  };

  const allWorkloadTitles = useMemo(() => {
    const titles = new Set(taskTemplates.map((t) => t.title));
    Object.values(schedules).forEach((day) => {
      (day?.slots || []).forEach((s) => {
        if (s.title) titles.add(s.title);
      });
    });
    return Array.from(titles);
  }, [taskTemplates, schedules]);

  const statsMap = useMemo(() => {
    const map = {};
    members.forEach((m) => {
      map[m.id] = {
        ...m,
        batteryCount: 0,
        totalAll: 0,
        byTitle: {},
        regularShifts: 0,
        penaltyShifts: 0,
      };
    });
    Object.keys(schedules)
      .sort()
      .forEach((date) => {
        if (statDateScope === "MONTH") {
          if (
            date < currentMonthInfo.firstDateISO ||
            date > currentMonthInfo.lastDateISO
          )
            return;
        } else if (statDateScope === "CUSTOM") {
          if (date < statCustomFrom || date > statCustomTo) return;
        }
        const day = schedules[date];
        if (!day) return;
        (day.batteryDutyIds || []).forEach((mId) => {
          if (map[mId]) {
            map[mId].batteryCount += 1;
            map[mId].totalAll += 1;
          }
        });
        (day.slots || []).forEach((s) => {
          if (!s.memberId || !map[s.memberId]) return;
          const st = map[s.memberId];
          st.totalAll += 1;
          st.byTitle[s.title] = (st.byTitle[s.title] || 0) + 1;
          if (s.isPenalty) st.penaltyShifts += 1;
          else st.regularShifts += 1;
        });
      });
    return map;
  }, [
    members,
    schedules,
    statDateScope,
    currentMonthInfo,
    statCustomFrom,
    statCustomTo,
  ]);

  const fairnessMetrics = useMemo(() => {
    const activeList = members.filter((m) => m.status === "ACTIVE");
    if (activeList.length === 0)
      return { index: 100, stdDev: 0, min: 0, max: 0 };
    const recent = Array.from(
      { length: 30 },
      (_, i) => schedules[addDaysISO(todayISO, -i)],
    );
    const counts = activeList.map((m) =>
      recent.reduce((n, day) => n + countDay(day, m.id), 0),
    );
    const min = Math.min(...counts);
    const max = Math.max(...counts);
    const adjusted = activeList.map((m, i) =>
      recent.reduce((n, day, k) => {
        const date = addDaysISO(todayISO, -k);
        if (!day || !inAbsence(m, date) || countDay(day, m.id)) return n;
        const available = activeList.filter((x) => !inAbsence(x, date)).length;
        return available
          ? n +
              ((day.batteryDutyIds || []).length +
                (day.slots || []).filter((s) => s.memberId && !s.isPenalty)
                  .length) /
                available
          : n;
      }, counts[i]),
    );
    const avg = adjusted.reduce((a, b) => a + b, 0) / counts.length;
    const variance =
      adjusted.reduce((acc, s) => acc + Math.pow(s - avg, 2), 0) /
      counts.length;
    const stdDev = Math.sqrt(variance);
    const index = Math.max(0, Math.min(100, Math.round(100 - stdDev * 15)));
    return { index, stdDev, min, max };
  }, [members, schedules, todayISO]);

  const filteredStatsList = useMemo(() => {
    return Object.values(statsMap)
      .filter((st) => {
        if (statSquadFilter !== 0 && st.squad !== statSquadFilter) return false;
        if (
          statSearch.trim() &&
          !st.fullName.toLowerCase().includes(statSearch.trim().toLowerCase())
        )
          return false;
        return true;
      })
      .sort((a, b) => {
        if (statSortBy === "NAME_ASC")
          return a.fullName.localeCompare(b.fullName, "ru");
        if (statSortBy === "TOTAL_ASC") return a.totalAll - b.totalAll;
        if (statSortBy === "TASK_DESC") {
          const getVal = (item) => {
            if (statTaskFilter === "ALL") return item.totalAll;
            if (statTaskFilter === "BATTERY") return item.batteryCount;
            if (statTaskFilter === "PENALTY") return item.penaltyShifts;
            return item.byTitle[statTaskFilter] || 0;
          };
          return getVal(b) - getVal(a);
        }
        return b.totalAll - a.totalAll;
      });
  }, [statsMap, statSquadFilter, statSearch, statSortBy, statTaskFilter]);

  // ==== ГЕНЕРАТОР ====
  const { fixed, regular, candidates, runScheduleGenerator } = distribution(
    maxShiftsPerWeek,
    hub.rules,
  );
  const [plan, setPlan] = useState(null);
  const [detail, explain] = useState(null);

  const warnFor = (map, d, s) =>
    s.memberId && !s.isPenalty && regular(map[addDaysISO(d, -1)], s.memberId);
  function replaceAbsent() {
    if (!isUserAdmin) return;
    const copy = structuredClone(schedules);
    const end = addDaysISO(todayISO, 29);
    let count = 0;
    const engine = distribution(maxShiftsPerWeek, hub.rules);
    for (const d of Object.keys(copy).sort()) {
      if (d < todayISO || d > end) continue;
      const day = copy[d];
      const used = new Set([
        ...(day.batteryDutyIds || []),
        ...(day.slots || []).map((x) => x.memberId),
      ]);
      for (const slot of day.slots || []) {
        const absent = getMember(slot.memberId);
        if (!absent || !inAbsence(absent, d) || engine.fixed(slot)) continue;
        const person = engine.candidates(copy, d, slot.title, members, used)[0];
        if (!person) continue;
        count++;
        used.add(person.id);
        Object.assign(slot, {
          memberId: person.id,
          reason: "Замена отсутствующего · " + person.why,
        });
      }
    }
    if (!count)
      return showToast(
        "Нет доступных замен. Закреплённые и ручные смены остаются на месте",
      );
    preview(copy, todayISO, end, "Замены за 30 дней · " + count);
  }
  function preview(
    updated,
    start,
    end,
    title,
    complete = null,
    logDetails = "",
    type = "RECALC",
    alternatives = null,
    nextHub = null,
  ) {
    const changes = [],
      alerts = [],
      blocks = [],
      rows = members.map((m) => ({ m, a: 0, b: 0 }));
    let open = 0;
    for (let d = start; d <= end; d = addDaysISO(d, 1)) {
      const day = updated[d] || {},
        old = schedules[d] || {},
        used = new Set();
      alerts.push(
        ...conflicts(
          day,
          d,
          members,
          hub.rules,
          updated[addDaysISO(d, -1)],
        ).map((msg) => d + " · " + msg),
      );
      for (const row of rows) {
        row.a += countDay(old, row.m.id);
        row.b += countDay(day, row.m.id);
      }
      const check = (
        id,
        penalty,
        unchanged = false,
        task = "Наряд по батарее",
      ) => {
        const m = getMember(id),
          name = m?.fullName || "Неизвестный";
        const reason = restriction(updated, d, m, task, hub.rules, penalty);
        if (reason)
          (unchanged ? alerts : blocks).push(d + " · " + name + " — " + reason);
        if (!penalty && maxShiftsPerWeek && !regular(old, id)) {
          const monday = addDaysISO(
            d,
            -((new Date(d + "T12:00").getDay() + 6) % 7),
          );
          let weekly = 0;
          for (let i = 0; i < 7; i++)
            weekly += countDay(updated[addDaysISO(monday, i)], id);
          if (weekly > maxShiftsPerWeek)
            blocks.push(d + " · " + name + " — превышен недельный лимит");
        }
        if (
          !m ||
          inAbsence(m, d) ||
          (m.status !== "ACTIVE" && d >= todayISO) ||
          used.has(id) ||
          updated[addDaysISO(d, -1)]?.batteryDutyIds?.includes(id)
        )
          (unchanged &&
          m &&
          !used.has(id) &&
          !updated[addDaysISO(d, -1)]?.batteryDutyIds?.includes(id)
            ? alerts
            : blocks
          ).push(
            d +
              " · " +
              name +
              " — проверьте доступность, дубли и отдых после наряда",
          );
        used.add(id);
        if (!penalty && regular(updated[addDaysISO(d, -1)], id))
          alerts.push(d + " · " + name + " — второй день подряд");
        if (!penalty && d === end && regular(updated[addDaysISO(d, 1)], id))
          alerts.push(
            addDaysISO(d, 1) + " · " + name + " — второй день подряд",
          );
      };
      for (const id of day.batteryDutyIds || [])
        check(id, false, old.batteryDutyIds?.includes(id));
      for (const id of new Set([
        ...(day.batteryDutyIds || []),
        ...(old.batteryDutyIds || []),
      ])) {
        if (
          !!day.batteryDutyIds?.includes(id) !==
          !!old.batteryDutyIds?.includes(id)
        )
          changes.push({
            d,
            t: "Наряд по батарее",
            text:
              getName(id) +
              (day.batteryDutyIds?.includes(id) ? " назначен" : " снят"),
          });
      }
      for (const s of day.slots || []) {
        if (s.memberId)
          check(
            s.memberId,
            s.isPenalty,
            old.slots?.some(
              (t) =>
                t.id === s.id &&
                t.memberId === s.memberId &&
                !!t.isPenalty === !!s.isPenalty,
            ),
            s.title,
          );
        else open++;
        const before = old.slots?.find((t) => t.id === s.id);
        if (
          !before ||
          !!before.locked !== !!s.locked ||
          before.memberId !== s.memberId ||
          before.isPenalty !== s.isPenalty
        )
          changes.push({
            d,
            t: s.title,
            fromId: before?.memberId,
            toId: s.memberId,
            text:
              (before?.memberId ? getName(before.memberId) : "—") +
              " → " +
              (s.memberId ? getName(s.memberId) : "Свободно"),
            why: s.reason || s.unassignedReason,
          });
      }
      for (const s of old.slots || [])
        if (!day.slots?.some((t) => t.id === s.id))
          changes.push({ d, t: s.title, text: "Удаление задачи" });
    }
    const spread = (k) => {
      const counts = rows
        .filter((r) => r.m.status === "ACTIVE")
        .map((r) => r[k]);
      return counts.length ? Math.max(...counts) - Math.min(...counts) : 0;
    };
    setConfirmDialog(null);
    setRecalcConfirm(null);
    setRecalcModalOpen(false);
    setPlan({
      updated,
      start,
      end,
      title,
      complete,
      logDetails,
      type,
      changes,
      alerts,
      blocks,
      rows,
      open,
      before: spread("a"),
      after: spread("b"),
      revision: revision.current,
      alternatives,
      nextHub,
    });
  }
  function savePlan() {
    if (!isUserAdmin || !plan || plan.blocks.length) return;
    if (plan.revision !== revision.current) {
      setPlan(null);
      showToast("Данные изменились. Повторите расчёт.");
      return;
    }
    const { updated, title, start, end, complete } = plan;
    const { nextLogs, nextBackups } = createLogAndBackup(
      title,
      plan.logDetails || start + " — " + end,
      true,
      plan.type,
    );
    setPlan(null);
    if (plan.nextHub) setHub(plan.nextHub);
    setSchedules(updated);
    pushToCloudNow({
      schedules: updated,
      hub: plan.nextHub || hub,
      logs: nextLogs,
      backups: nextBackups,
    });
    if (complete) complete();
    else showToast("Расписание обновлено", true);
  }
  const executeRecalculateRange = (from, to, reset) => {
    if (!isUserAdmin) return;
    if (!from || !to || from > to || daysDiff(from, to) > 365) {
      showToast("Выберите от 1 до 366 дней");
      return;
    }
    const variants = [0, 1, 2].map(
      (n) =>
        distribution(maxShiftsPerWeek, hub.rules, n).runScheduleGenerator(
          schedules,
          !reset,
          from,
          daysDiff(from, to) + 1,
          members,
          taskTemplates,
        ).updatedSchedules,
    );
    const select = (index) =>
      preview(
        variants[index],
        from,
        to,
        reset ? "Перерасчёт" : "Заполнение свободных задач",
        null,
        "",
        "RECALC",
        {
          select,
          index,
          stats: variants.map((v) => {
            const totals = members
              .filter((m) => m.status === "ACTIVE")
              .map((m) =>
                Object.keys(v).reduce(
                  (n, d) =>
                    n + (d >= from && d <= to ? countDay(v[d], m.id) : 0),
                  0,
                ),
              );
            return totals.length
              ? Math.max(...totals) - Math.min(...totals)
              : 0;
          }),
          rev: revision.current,
        },
      );
    select(0);
  };
  const fillEmptyDaysInMonth = () =>
    executeRecalculateRange(
      currentMonthInfo.firstDateISO,
      currentMonthInfo.lastDateISO,
      false,
    );

  const askConfirmDeleteSlot = (dateStr, slotObj) => {
    if (!isUserAdmin) return;
    const nextSchedules = {
      ...schedules,
      [dateStr]: {
        ...schedules[dateStr],
        slots: (schedules[dateStr]?.slots || []).filter(
          (s) => s.id !== slotObj.id,
        ),
      },
    };
    executeWithCascadeCheck(
      dateStr,
      { schedules: nextSchedules },
      "🗑 Удалена задача",
      `${formatRuDate(dateStr)}: удалена «${slotObj.title}» (${getName(slotObj.memberId)})`,
      "ASSIGNMENT",
      {
        title: "🗑 Удалить задачу?",
        message: `Удалить «${slotObj.title}» (${getName(slotObj.memberId)}) из ${formatRuDate(dateStr)}?`,
        confirmLabel: "Удалить",
      },
      () => {
        if (modalSlot) setModalSlot(null);
        showToast("Удалено", true);
      },
    );
  };

  const askConfirmClearDay = (dateStr) => {
    if (!isUserAdmin) return;
    const nextSchedules = {
      ...schedules,
      [dateStr]: {
        ...schedules[dateStr],
        date: dateStr,
        batteryDutyIds: [],
        slots: [],
      },
    };
    executeWithCascadeCheck(
      dateStr,
      { schedules: nextSchedules },
      "🗑 Очистка суток",
      `${formatRuDate(dateStr)}`,
      "CLEAR",
      {
        title: `🗑 Очистить сутки ${formatRuDate(dateStr)}?`,
        message: `Дежурства и наряды на ${dateStr} будут сняты. Занятия, заметки и поручения останутся.`,
        confirmLabel: "Да, очистить",
      },
      () => showToast("Сутки очищены", true),
    );
  };

  const handleAssignMember = (newMemberId) => {
    if (!isUserAdmin || !modalSlot) return;
    haptic("light");
    const { date, slot } = modalSlot;
    const oldName = getName(slot.memberId);
    const newName = getName(newMemberId);
    const isPenalty = assignMode === "PENALTY";
    const busy = new Set([
      ...(schedules[date]?.batteryDutyIds || []),
      ...(schedules[date]?.slots || [])
        .filter((s) => s.id !== slot.id)
        .map((s) => s.memberId),
    ]);
    const options = candidates(
      schedules,
      date,
      slot.title,
      members,
      busy,
      isPenalty,
    );
    const picked = options.find((m) => m.id === newMemberId);
    if (!picked || picked.adj > options[0].adj)
      return showToast("Выберите свободного человека без смежной смены");
    const nextSchedules = {
      ...schedules,
      [date]: {
        ...schedules[date],
        slots: (schedules[date]?.slots || []).map((s) =>
          s.id === slot.id
            ? {
                ...s,
                reason: null,
                memberId: newMemberId,
                isPenalty,
                isManual: true,
                locked: true,
                unassignedReason: null,
              }
            : s,
        ),
      },
    };

    executeWithCascadeCheck(
      date,
      { schedules: nextSchedules },
      isPenalty ? "⚠ Штрафной наряд" : "🔄 Замена",
      `${formatRuDate(date)} [${slot.title}]: ${oldName} → ${newName}`,
      isPenalty ? "PENALTY" : "ASSIGNMENT",
      null,
      () => {
        setModalSlot(null);
        showToast(`✅ ${newName}`, true);
      },
    );
  };

  const clearSlotAssignment = (dateStr, slotObj, e) => {
    if (e) e.stopPropagation();
    if (!isUserAdmin) return;
    haptic("light");
    const nextSchedules = {
      ...schedules,
      [dateStr]: {
        ...schedules[dateStr],
        slots: (schedules[dateStr]?.slots || []).map((s) =>
          s.id === slotObj.id
            ? {
                ...s,
                reason: null,
                memberId: null,
                isManual: false,
                isPenalty: false,
                locked: false,
                unassignedReason: null,
              }
            : s,
        ),
      },
    };
    executeWithCascadeCheck(
      dateStr,
      { schedules: nextSchedules },
      "🧹 Снят боец",
      `${formatRuDate(dateStr)} [${slotObj.title}]`,
      "ASSIGNMENT",
      null,
      () => showToast("Снято", true),
    );
  };

  const replaceWithBestCandidate = (dateStr, slotObj, e) => {
    if (e) e.stopPropagation();
    if (!isUserAdmin) return;
    haptic("medium");
    const day = schedules[dateStr];
    if (!day) return;
    const usedToday = new Set([
      ...(day.batteryDutyIds || []),
      ...(day.slots || [])
        .filter((s) => s.id !== slotObj.id)
        .map((s) => s.memberId)
        .filter(Boolean),
    ]);
    const best = candidates(
      schedules,
      dateStr,
      slotObj.title,
      members,
      usedToday,
      slotObj.isPenalty,
    )[0];

    if (best && best.id === slotObj.memberId && slotObj.locked)
      return showToast("Уже выбран лучший кандидат");
    if (!best) {
      showToast("Кандидат не найден");
      return;
    }
    const nextSchedules = {
      ...schedules,
      [dateStr]: {
        ...schedules[dateStr],
        slots: schedules[dateStr].slots.map((s) =>
          s.id === slotObj.id
            ? {
                ...s,
                reason: best.why,
                memberId: best.id,
                isManual: true,
                locked: true,
                unassignedReason: null,
              }
            : s,
        ),
      },
    };
    executeWithCascadeCheck(
      dateStr,
      { schedules: nextSchedules },
      "⭐ Лучший кандидат",
      `${formatRuDate(dateStr)} [${slotObj.title}]: ${getName(slotObj.memberId)} → ${best.fullName}`,
      "ASSIGNMENT",
      null,
      () => {
        if (modalSlot) setModalSlot(null);
        showToast(`⭐ ${best.fullName}`, true);
      },
    );
  };

  const replaceWithRandomLeastLoaded = (dateStr, slotObj, e) => {
    if (e) e.stopPropagation();
    if (!isUserAdmin) return;
    haptic("medium");
    const day = schedules[dateStr];
    if (!day) return;
    const usedToday = new Set([
      ...(day.batteryDutyIds || []),
      ...(day.slots || []).map((s) => s.memberId).filter(Boolean),
    ]);
    const chosen = candidates(
      schedules,
      dateStr,
      slotObj.title,
      members,
      usedToday,
      slotObj.isPenalty,
    )[0];
    if (!chosen) return showToast("Нет свободных");

    const nextSchedules = {
      ...schedules,
      [dateStr]: {
        ...schedules[dateStr],
        slots: schedules[dateStr].slots.map((s) =>
          s.id === slotObj.id
            ? {
                ...s,
                reason: chosen.why,
                memberId: chosen.id,
                isManual: true,
                locked: true,
                unassignedReason: null,
              }
            : s,
        ),
      },
    };
    executeWithCascadeCheck(
      dateStr,
      { schedules: nextSchedules },
      "🎲 Следующий по очереди",
      `${formatRuDate(dateStr)} [${slotObj.title}]: ${getName(slotObj.memberId)} → ${chosen.fullName}`,
      "ASSIGNMENT",
      null,
      () => {
        if (modalSlot) setModalSlot(null);
        showToast(`🎲 ${chosen.fullName}`, true);
      },
    );
  };

  const toggleBatteryDutyMember = (dateStr, memberId) => {
    if (!isUserAdmin) return;
    haptic("light");
    const day = schedules[dateStr] || {
      date: dateStr,
      batteryDutyIds: [],
      slots: [],
    };
    const currentList = Array.from(new Set(day.batteryDutyIds || []));
    const exists = currentList.includes(memberId);
    const nextList = exists
      ? currentList.filter((id) => id !== memberId)
      : Array.from(new Set([...currentList, memberId]));
    const updatedSchedules = {
      ...schedules,
      [dateStr]: { ...day, batteryDutyIds: nextList },
    };

    if (!exists) {
      const m = getMember(memberId),
        tomorrow = addDaysISO(dateStr, 1);
      if (
        !m ||
        m.status !== "ACTIVE" ||
        inAbsence(m, dateStr) ||
        isRecoveringFromBatteryDuty(memberId, dateStr) ||
        schedules[tomorrow]?.batteryDutyIds?.includes(memberId)
      )
        return showToast(
          "Нельзя назначить · отсутствие или обязательный отдых",
        );
      for (const d of [dateStr, tomorrow]) {
        const target = updatedSchedules[d];
        if (!target?.slots?.some((s) => s.memberId === memberId)) continue;
        if (target.slots.some((s) => s.memberId === memberId && fixed(s)))
          return showToast(
            "Сначала снимите ручное назначение за " + formatRuDate(d),
          );
        const busy = new Set([
          memberId,
          ...(target.batteryDutyIds || []),
          ...target.slots.map((s) => s.memberId),
        ]);
        updatedSchedules[d] = {
          ...target,
          slots: target.slots.map((s) => {
            if (s.memberId !== memberId) return s;
            const pick = candidates(
              updatedSchedules,
              d,
              s.title,
              members,
              busy,
            )[0];
            if (pick) busy.add(pick.id);
            return {
              ...s,
              memberId: pick?.id || null,
              reason: pick?.why || null,
              unassignedReason: pick ? null : "Нет свободных",
            };
          }),
        };
      }
    }

    executeWithCascadeCheck(
      dateStr,
      { schedules: updatedSchedules },
      "🛡️ Наряд по батарее",
      `${formatRuDate(dateStr)}: ${getName(memberId)} (${exists ? "снят" : "назначен"})`,
      "BATTERY",
    );
  };

  const handleAddCustomSlotToDay = (e) => {
    e.preventDefault();
    if (!isUserAdmin || !addSlotDate || !customSlotTitle.trim()) return;
    const day = schedules[addSlotDate] || {
      date: addSlotDate,
      batteryDutyIds: [],
      slots: [],
    };
    const usedToday = new Set([
      ...(day.batteryDutyIds || []),
      ...(day.slots || []).map((s) => s.memberId).filter(Boolean),
    ]);
    const chosen = candidates(
      schedules,
      addSlotDate,
      customSlotTitle.trim(),
      members,
      usedToday,
    )[0];

    const newSlot = {
      id: `${addSlotDate}_custom_${Date.now()}`,
      date: addSlotDate,
      title: customSlotTitle.trim(),
      memberId: chosen ? chosen.id : null,
      isPenalty: false,
      isManual: true,
      locked: !!chosen,
      unassignedReason: null,
      reason: chosen?.why || null,
    };
    const nextSchedules = {
      ...schedules,
      [addSlotDate]: { ...day, slots: [...(day.slots || []), newSlot] },
    };
    executeWithCascadeCheck(
      addSlotDate,
      { schedules: nextSchedules },
      "➕ Добавлена задача",
      `${formatRuDate(addSlotDate)}: «${newSlot.title}» → ${chosen ? getName(chosen.id) : "—"}`,
      "ASSIGNMENT",
      null,
      () => {
        setCustomSlotTitle("");
        setAddSlotDate(null);
        showToast("Добавлено", true);
      },
    );
  };

  const copyDayStructure = (fromDate) => {
    if (!isUserAdmin) return;
    const fromDay = schedules[fromDate] || { slots: [] };
    if (!fromDay.slots?.length) {
      showToast("Нет структуры для копирования");
      return;
    }
    setCopyModalDate(fromDate);
    setCopyRange({
      from: addDaysISO(fromDate, 1),
      to: addDaysISO(fromDate, 6),
    });
  };

  const applyCopyDayStructure = () => {
    if (!isUserAdmin) return;
    if (!copyModalDate || !copyRange.from || !copyRange.to) return;
    if (
      copyRange.from > copyRange.to ||
      daysDiff(copyRange.from, copyRange.to) >= 400
    )
      return showToast("Выберите от 1 до 400 дней");
    const fromDay = schedules[copyModalDate] || { slots: [] };
    const nextSchedules = { ...schedules };
    let cursor = copyRange.from;
    const guard = 400;
    let i = 0;
    while (cursor <= copyRange.to && i < guard) {
      const existing = nextSchedules[cursor] || {
        date: cursor,
        batteryDutyIds: [],
        slots: [],
      };
      const templateSlots = fromDay.slots.map((s, idx) => ({
        id: `${cursor}_copy_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        date: cursor,
        title: s.title,
        memberId: null,
        isPenalty: false,
        isManual: false,
        locked: false,
        unassignedReason: null,
      }));
      if (existing.slots?.some(fixed)) {
        showToast(
          "Копирование отменено. Есть закреплённые назначения за " +
            formatRuDate(cursor),
        );
        return;
      }
      nextSchedules[cursor] = {
        ...existing,
        date: cursor,
        slots: templateSlots,
      };
      cursor = addDaysISO(cursor, 1);
      i++;
    }
    const { nextLogs } = createLogAndBackup(
      "📋 Копирование структуры",
      `${copyModalDate} → ${copyRange.from}…${copyRange.to}`,
      false,
      "ASSIGNMENT",
    );
    setSchedules(nextSchedules);
    pushToCloudNow({ schedules: nextSchedules, logs: nextLogs });
    setCopyModalDate(null);
    showToast("Структура скопирована");
  };

  function saveEntry(previous, next, repeat = 1) {
    if (!isUserAdmin) throw Error("Нет прав на редактирование.");
    let updated = changeEntry(schedules, members, previous, next);
    if (next?.item.kind === "lesson" && !previous)
      for (let i = 1; i < Math.min(53, repeat); i++)
        updated = changeEntry(updated, members, null, {
          date: addDaysISO(next.date, i * 7),
          item: { ...next.item, id: crypto.randomUUID() },
        });
    if (next?.item.file && JSON.stringify(updated).length > 3000000)
      throw Error(
        "Недостаточно места для вложения. Уменьшите файл или число повторов.",
      );
    const { date, item } = next || previous;
    const label = { lesson: "Занятие", task: "Поручение", note: "Заметка" };
    const action = !next ? "Удалено" : previous ? "Изменено" : "Добавлено";
    const { nextLogs, nextBackups } = createLogAndBackup(
      label[item.kind],
      action + " · " + date + " · " + item.title.slice(0, 60),
      !!previous,
    );
    setSchedules(updated);
    pushToCloudNow({
      schedules: updated,
      logs: nextLogs,
      backups: nextBackups,
    });
    showToast(action);
  }

  const saveDayNote = () => {
    if (!isUserAdmin) return;
    if (!noteModalDate) return;
    if ((schedules[noteModalDate]?.note || "") !== originalNote.current)
      return alert(
        "Заметка уже изменилась. Скопируйте свой текст и откройте её заново.",
      );
    const day = schedules[noteModalDate] || {
      date: noteModalDate,
      batteryDutyIds: [],
      slots: [],
    };
    const nextSchedules = {
      ...schedules,
      [noteModalDate]: { ...day, note: noteText.trim() || null },
    };
    const { nextLogs } = createLogAndBackup(
      "📝 Заметка",
      `${formatRuDate(noteModalDate)}: ${noteText.slice(0, 40)}`,
      false,
      "OTHER",
    );
    setSchedules(nextSchedules);
    pushToCloudNow({ schedules: nextSchedules, logs: nextLogs });
    setNoteModalDate(null);
    showToast("Заметка сохранена");
  };

  const addAbsence = () => {
    if (!isUserAdmin) return;
    if (!absenceModalMember || !absenceForm.from || !absenceForm.to) return;
    if (absenceForm.from > absenceForm.to)
      return showToast("Проверьте даты отсутствия");
    const nextMembers = members.map((m) =>
      m.id === absenceModalMember.id
        ? { ...m, absences: [...(m.absences || []), { ...absenceForm }] }
        : m,
    );
    const { nextLogs } = createLogAndBackup(
      "🚫 Отсутствие",
      `${absenceModalMember.fullName}: ${absenceForm.from}…${absenceForm.to}`,
      false,
      "STATUS",
    );
    setMembers(nextMembers);
    pushToCloudNow({ members: nextMembers, logs: nextLogs });
    setAbsenceModalMember(null);
    setAbsenceForm({ from: "", to: "", reason: "" });
    showToast("Отсутствие добавлено");
  };

  const removeAbsence = (memberId, idx) => {
    if (!isUserAdmin) return;
    const nextMembers = members.map((m) =>
      m.id === memberId
        ? { ...m, absences: (m.absences || []).filter((_, i) => i !== idx) }
        : m,
    );
    setMembers(nextMembers);
    pushToCloudNow({ members: nextMembers });
    showToast("Удалено");
  };

  const resetAllData = () => {
    if (!isUserAdmin) return;
    const opened = revision.current;
    setConfirmDialog({
      title: "⚠ Сбросить всё?",
      message:
        "Будет создан бэкап. График, обмены, подтверждения, занятия, поручения, заметки и журнал будут очищены. Правила, объявления, шаблоны и личный состав сохранятся.",
      confirmLabel: "Сбросить",
      onConfirm: () => {
        if (opened !== revision.current) {
          setConfirmDialog(null);
          return showToast("Данные изменились. Повторите действие.");
        }
        const snap = {
          id: `bk_${Date.now()}`,
          time: new Date().toLocaleString("ru-RU"),
          type: "RESET",
          label: "Снимок перед сбросом",
          scheduleActivity: { swaps: hub.swaps || [], acks: hub.acks || {} },
          schedules: JSON.parse(JSON.stringify(schedules)),
          members: JSON.parse(JSON.stringify(members)),
        };
        const nextBackups = [snap, ...backups.slice(0, 7)];
        const emptySchedules = {};
        const nextHub = { ...hub, swaps: [], acks: {} };
        setHub(nextHub);
        setSchedules(emptySchedules);
        setLogs([]);
        setBackups(nextBackups);
        pushToCloudNow({
          schedules: emptySchedules,
          hub: nextHub,
          logs: [],
          backups: nextBackups,
        });
        setConfirmDialog(null);
        showToast("Сброшено. Бэкап сохранён.");
      },
    });
  };

  const getAssignmentWarnings = (dateStr, memberId) => {
    const w = [];
    const m = getMember(memberId);
    if (!m || m.status !== "ACTIVE") w.push("Не в строю");
    if (m && inAbsence(m, dateStr)) w.push("Отсутствует");
    if (schedules[dateStr]?.batteryDutyIds?.includes(memberId))
      w.push("Уже в наряде");
    if (
      schedules[dateStr]?.slots?.some(
        (s) =>
          s.memberId === memberId && (!modalSlot || s.id !== modalSlot.slot.id),
      )
    )
      w.push("Уже назначен");
    if (isRecoveringFromBatteryDuty(memberId, dateStr))
      w.push("Отдыхает после наряда");
    const title = modalSlot?.slot?.title || "Наряд по батарее";
    const penalty = !!modalSlot && assignMode === "PENALTY";
    const limit = restriction(schedules, dateStr, m, title, hub.rules, penalty);
    if (limit) w.push(limit);
    if (maxShiftsPerWeek && !penalty) {
      const monday = addDaysISO(
        dateStr,
        -((new Date(dateStr + "T12:00").getDay() + 6) % 7),
      );
      let shifts = 0;
      for (let i = 0; i < 7; i++) {
        const d = addDaysISO(monday, i);
        if (d !== dateStr) shifts += countDay(schedules[d], memberId);
      }
      if (shifts >= maxShiftsPerWeek) w.push("Недельный лимит");
    }
    return w;
  };

  const copyTodayTomorrowToChat = async () => {
    const lines = [`📋 *СВОДКА ДЕЖУРСТВ И НАРЯДОВ*`, ""];
    [
      { title: "СЕГОДНЯ", iso: todayISO, d: todayDay },
      { title: "ЗАВТРА", iso: tomorrowISO, d: tomorrowDay },
    ].forEach(({ title, iso, d }) => {
      lines.push(`📅 *${title}: ${formatRuDate(iso).toUpperCase()}* (${iso})`);
      if (d.note) lines.push(`📝 Заметка: _${d.note}_`);
      if (d.batteryDutyIds?.length > 0) {
        lines.push(
          `🛡️ Наряд по батарее: *${d.batteryDutyIds.map((id) => getMember(id)?.fullName).join(", ")}*`,
        );
      }
      if (!d.slots || d.slots.length === 0) {
        lines.push(`— Задач нет`);
      } else {
        d.slots.forEach((s) => {
          lines.push(
            `• ${s.title}: *${getName(s.memberId)}*${s.isPenalty ? " [ШТРАФ]" : ""}`,
          );
        });
      }
      lines.push("");
    });
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
    } catch {
      showToast("Не удалось скопировать");
      return;
    }
    showToast("📤 Сводка (Сегодня/Завтра) скопирована!");
  };

  const runBuiltInUnitTests = () => {
    const INITIAL_MEMBERS = Array.from({ length: 20 }, (_, i) => ({
      id: "test" + i,
      status: "ACTIVE",
      fullName: "Тест " + i,
      absences: [],
      squad: (i % 3) + 1,
    }));
    const { runScheduleGenerator } = distribution(0);
    const results = [];
    try {
      const r1 = runScheduleGenerator(
        {},
        false,
        "2026-10-01",
        14,
        INITIAL_MEMBERS,
        INITIAL_TEMPLATES,
      );
      const counts1 = {};
      INITIAL_MEMBERS.forEach((m) => (counts1[m.id] = 0));
      Object.values(r1.updatedSchedules).forEach((d) =>
        d.slots.forEach((s) => {
          if (s.memberId) counts1[s.memberId] += 1;
        }),
      );
      const vals = Object.values(counts1);
      const spread = Math.max(...vals) - Math.min(...vals);
      results.push({
        name: "1. Равномерность 23/14",
        passed: spread <= 2,
        detail: `Разброс: ${spread}`,
      });

      const allSick = INITIAL_MEMBERS.map((m) => ({ ...m, status: "SICK" }));
      const rSick = runScheduleGenerator(
        {},
        false,
        "2026-10-01",
        5,
        allSick,
        INITIAL_TEMPLATES,
      );
      const hasAssign = Object.values(rSick.updatedSchedules).some((d) =>
        d.slots.some((s) => s.memberId),
      );
      results.push({
        name: "2. Все больны → пусто",
        passed: !hasAssign,
        detail: `Назначено: ${hasAssign ? "да" : "нет"}`,
      });

      const oneMember = [
        {
          id: "x1",
          fullName: "Один",
          squad: 1,
          status: "ACTIVE",
          absences: [],
        },
      ];
      const rOne = runScheduleGenerator(
        {},
        false,
        "2026-10-01",
        3,
        oneMember,
        INITIAL_TEMPLATES,
      );
      const valid = validateSchedule(rOne.updatedSchedules, oneMember);
      results.push({
        name: "3. 1 боец, нет двойных",
        passed: valid.errors.length === 0,
        detail: `Ошибок: ${valid.errors.length}`,
      });

      const withAbsence = [
        {
          ...INITIAL_MEMBERS[0],
          absences: [{ from: "2026-10-01", to: "2026-10-05", reason: "тест" }],
        },
        ...INITIAL_MEMBERS.slice(1),
      ];
      const rAbs = runScheduleGenerator(
        {},
        false,
        "2026-10-01",
        5,
        withAbsence,
        INITIAL_TEMPLATES,
      );
      const inAbs = Object.values(rAbs.updatedSchedules).some((d) =>
        d.slots.some((s) => s.memberId === INITIAL_MEMBERS[0].id),
      );
      results.push({
        name: "4. Отсутствие соблюдается",
        passed: !inAbs,
        detail: `Назначен: ${inAbs ? "да" : "нет"}`,
      });

      const batSeed = {
        "2026-10-05": {
          date: "2026-10-05",
          batteryDutyIds: [INITIAL_MEMBERS[0].id],
          slots: [],
        },
      };
      const rBat = runScheduleGenerator(
        batSeed,
        true,
        "2026-10-05",
        3,
        INITIAL_MEMBERS,
        INITIAL_TEMPLATES,
      );
      const onD = rBat.updatedSchedules["2026-10-05"].slots.some(
        (s) => s.memberId === INITIAL_MEMBERS[0].id,
      );
      const onD1 = rBat.updatedSchedules["2026-10-06"].slots.some(
        (s) => s.memberId === INITIAL_MEMBERS[0].id,
      );
      results.push({
        name: "5. Защита D и D+1",
        passed: !onD && !onD1,
        detail: `D: ${onD ? "да" : "нет"}, D+1: ${onD1 ? "да" : "нет"}`,
      });

      const rMany = runScheduleGenerator(
        {},
        false,
        "2026-10-01",
        10,
        INITIAL_MEMBERS,
        INITIAL_TEMPLATES,
      );
      const vMany = validateSchedule(rMany.updatedSchedules, INITIAL_MEMBERS);
      results.push({
        name: "6. Валидатор на 10 днях",
        passed: vMany.errors.length === 0,
        detail: `Ошибок: ${vMany.errors.length}`,
      });
    } catch (err) {
      results.push({
        name: "Ошибка тестов",
        passed: false,
        detail: String(err),
      });
    }
    setTestResults(results);
  };

  const visibleDays = useMemo(() => {
    const datesToShow =
      dayFilterMode === "SINGLE_DAY"
        ? [selectedDayISO]
        : currentMonthInfo.datesList;
    return datesToShow.map(
      (iso) => schedules[iso] || { date: iso, batteryDutyIds: [], slots: [] },
    );
  }, [schedules, currentMonthInfo, dayFilterMode, selectedDayISO]);

  const todayDay = schedules[todayISO] || {
    date: todayISO,
    batteryDutyIds: [],
    slots: [],
  };
  const tomorrowDay = schedules[tomorrowISO] || {
    date: tomorrowISO,
    batteryDutyIds: [],
    slots: [],
  };
  const [mode, modeSet] = useState("Обзор");
  const [offset, shift] = useState(0);
  const [chosenPerson, pick] = useState(() => localStorage.dutyPerson || "");
  const who = profile?.memberId || chosenPerson;
  const actor = {
    role: DEMO ? "owner" : profile?.role || (isUserAdmin ? "owner" : "cadet"),
    // A local selection on the legacy server only filters the already visible schedule.
    memberId: DEMO
      ? who || String(members[0]?.id || "")
      : profile?.role
        ? profile.memberId
        : who,
  };
  function commit(label, patch, backup = false) {
    if (!isUserAdmin) return false;
    const { nextLogs, nextBackups } = createLogAndBackup(label, "", backup);
    if (patch.hub) setHub(patch.hub);
    if (patch.schedules) setSchedules(patch.schedules);
    if (patch.members) setMembers(patch.members);
    pushToCloudNow({ ...patch, logs: nextLogs, backups: nextBackups });
    showToast(label);
    return true;
  }
  const submitting = useRef(false);
  async function act(input) {
    if (submitting.current) return false;
    submitting.current = true;
    try {
      const data = respond({ schedules, hub, members }, actor, input, todayISO);
      if (input.file && JSON.stringify(data.schedules).length > 3000000)
        throw Error("Недостаточно места для вложения");
      if (DEMO || isUserAdmin)
        return commit(data.summary, {
          schedules: data.schedules,
          hub: data.hub,
        });
      const r = await request({
        action: "respond",
        input,
        base: version.current,
      });
      if (!r.ok) {
        if (r.status === 409) await pullFromCloudNow();
        throw Error(
          r.status === 409
            ? "Данные изменились. Повторите действие."
            : "Не удалось сохранить. Проверьте права и сеть.",
        );
      }
      await pullFromCloudNow();
      showToast(data.summary);
      return true;
    } catch (e) {
      showToast(e.message);
      return false;
    } finally {
      submitting.current = false;
    }
  }
  function approve(swap) {
    if (!isUserAdmin || swap.status !== "agreed") return;
    const updated = structuredClone(schedules);
    const a = updated[swap.date]?.slots?.find((s) => s.id === swap.slot),
      b = updated[swap.to]?.slots?.find((s) => s.id === swap.other);
    const [start, end] = [swap.date, swap.to].sort();
    if (
      !a ||
      !b ||
      a.isPenalty ||
      b.isPenalty ||
      String(a.memberId) !== swap.from ||
      String(b.memberId) !== swap.peer ||
      start < todayISO ||
      daysDiff(start, end) > 365
    )
      return showToast("Обмен устарел или превышает год");
    [a.memberId, b.memberId] = [b.memberId, a.memberId];
    for (const s of [a, b])
      Object.assign(s, { locked: true, isManual: true, reason: "Обмен" });
    preview(
      updated,
      start,
      end,
      "Обмен дежурствами",
      null,
      "",
      "ASSIGNMENT",
      null,
      {
        ...hub,
        acks: Object.fromEntries(
          Object.entries(hub.acks || {}).filter(
            ([k]) => k !== swap.date + "/" + a.id && k !== swap.to + "/" + b.id,
          ),
        ),
        swaps: hub.swaps.map((x) =>
          x.id === swap.id ? { ...x, status: "approved" } : x,
        ),
      },
    );
  }
  function restoreRecord(source, date, id) {
    const day = source[date];
    if (!day || !isUserAdmin) return;
    const target = schedules[date] || { date, slots: [], batteryDutyIds: [] };
    if (id === "slots") {
      const copy = {
        ...schedules,
        [date]: {
          ...target,
          slots: day.slots || [],
          batteryDutyIds: day.batteryDutyIds || [],
        },
      };
      if (
        validateSchedule(copy, members).errors.some(
          (e) => e.startsWith(date) || e.startsWith(addDaysISO(date, 1)),
        )
      )
        return showToast("Конфликт назначений или отдыха");
      preview(copy, date, date, "Возврат дежурств", null, "", "RESTORE");
      return;
    }
    const next = { ...target };
    if (id === "primary") next.note = day.note;
    else {
      const entry = day.planner?.find((i) => i.id === id);
      if (!entry) return showToast("Запись не найдена");
      if (
        entry.kind === "task" &&
        !members.some((m) => String(m.id) === String(entry.memberId))
      )
        return showToast("Исполнитель отсутствует в списке");
      if (
        Object.entries(schedules).some(
          ([k, d]) => k !== date && d.planner?.some((i) => i.id === id),
        )
      )
        return showToast("Запись перенесена на другую дату");
      next.planner = [
        ...(target.planner || []).filter((i) => i.id !== id),
        entry,
      ];
    }
    if (confirm("Восстановить выбранную запись за " + date + "?"))
      commit(
        "Запись восстановлена",
        { schedules: { ...schedules, [date]: next } },
        true,
      );
  }
  const [notify, toggle] = useState(() => localStorage.dutyAlert === "yes");
  const [install, offer] = useState(() => window.installEvent);
  const [help, guide] = useState(false);
  useEffect(() => {
    const refresh = () => offer(window.installEvent);
    window.addEventListener("installchange", refresh);
    refresh();
    return () => window.removeEventListener("installchange", refresh);
  }, []);
  const start = addDaysISO(
    todayISO,
    offset * 7 - ((new Date(todayISO + "T12:00").getDay() + 6) % 7),
  );
  const jobs = (day, id) => [
    ...(day?.batteryDutyIds?.some((v) => String(v) === id)
      ? ["Дежурство по батарее"]
      : []),
    ...(day?.slots || [])
      .filter((s) => s.memberId != null && String(s.memberId) === id)
      .map((s) => s.title),
  ];
  const dates = Object.keys(schedules).sort();
  const mine =
    who && members.some((m) => String(m.id) === who)
      ? dates.filter((d) => jobs(schedules[d], who).length)
      : [];
  const upcoming = mine.filter((d) => d >= todayISO);
  const rows =
    mode === "Мои дежурства"
      ? upcoming
      : mode === "Неделя"
        ? Array.from({ length: 7 }, (_, i) => addDaysISO(start, i))
        : [todayISO, tomorrowISO];
  const reminder = upcoming.find((d) => d > todayISO);
  const alertKey = who + "_" + tomorrowISO;
  useEffect(() => {
    if (
      !notify ||
      waiting ||
      offline ||
      reminder !== tomorrowISO ||
      localStorage.dutySeen === alertKey ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    )
      return;
    let stop = false;
    (async () => {
      const opts = {
        body: "Откройте расписание, чтобы проверить назначение.",
        tag: alertKey,
      };
      const reg = await navigator.serviceWorker?.getRegistration();
      if (stop) return;
      if (reg?.active && reg.showNotification)
        await reg.showNotification("Завтра дежурство", opts);
      else new Notification("Завтра дежурство", opts);
      localStorage.dutySeen = alertKey;
    })().catch(() => {
      toggle(false);
      localStorage.dutyAlert = "no";
      showToast("Используйте напоминание в календаре");
    });
    return () => {
      stop = true;
    };
  }, [notify, waiting, offline, reminder, alertKey]);
  async function enable() {
    if (window.DutyNative) {
      const d = mine.find((v) => v >= todayISO);
      if (d) calendarFile(d);
      else showToast("Нет предстоящих дежурств");
      return;
    }
    let ok = false;
    try {
      ok =
        !notify &&
        "Notification" in window &&
        (await Notification.requestPermission()) === "granted";
    } catch {}
    if (!notify && !ok)
      showToast("Уведомления недоступны. Используйте календарь.");
    localStorage.dutyAlert = ok ? "yes" : "no";
    toggle(ok);
  }
  function calendarFile(d) {
    const date = (x) => x.replaceAll("-", "");
    const stamp =
      new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    if (window.DutyNative) {
      window.DutyNative.calendar(d, jobs(schedules[d], who).join(", "));
      return;
    }
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Duty//Schedule//RU",
      "BEGIN:VEVENT",
      "UID:duty-" + date(d) + "@egorka911.github.io",
      "DTSTAMP:" + stamp,
      "SUMMARY:" +
        jobs(schedules[d], who)
          .join(", ")
          .replace(/([\\,;])/g, "\\$1")
          .replace(/[\r\n]+/g, " "),
      "DTSTART;VALUE=DATE:" + date(d),
      "DTEND;VALUE=DATE:" + date(addDaysISO(d, 1)),
      "BEGIN:VALARM",
      "TRIGGER:-PT6H",
      "ACTION:DISPLAY",
      "DESCRIPTION:Завтра дежурство",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([ics], { type: "text/calendar;charset=utf-8" }),
    );
    link.download = "duty-" + d + ".ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  const totals = {};
  const value = (m) =>
    statTaskFilter === "ALL"
      ? m.totalAll
      : statTaskFilter === "BATTERY"
        ? m.batteryCount
        : statTaskFilter === "PENALTY"
          ? m.penaltyShifts
          : m.byTitle[statTaskFilter] || 0;
  filteredStatsList.forEach((m) => {
    const t = (totals[m.squad] ??= { n: 0, sum: 0 });
    t.n++;
    t.sum += value(m);
  });
  const peak = Math.max(1, ...filteredStatsList.map(value));
  const maxSum = Math.max(1, ...Object.values(totals).map((t) => t.sum));
  const difference = (d) => daysDiff(d, todayISO);
  const labelFor = (d) =>
    d === todayISO
      ? "Сегодня"
      : d === tomorrowISO
        ? "Завтра"
        : d < todayISO
          ? "Прошло"
          : "Через " + difference(d) + " дн.";

  return {
    oled,
    theme,
    setTheme,
    hub,
    profile,
    teamEnabled: DEMO || Boolean(profile?.role),
    act,
    actor,
    approve,
    commit,
    replaceAbsent,
    restoreRecord,
    jobs,
    volatile: volatile || demoFull,
    version,
    revision,
    enable,
    openPlanner,
    planDate,
    setPlanDate,
    saveEntry,
    HighlightText,
    SQUAD_BADGE,
    STATUS_INFO,
    absenceForm,
    absenceModalMember,
    addAbsence,
    addDaysISO,
    addSlotDate,
    allWorkloadTitles,
    applyCopyDayStructure,
    askConfirmClearDay,
    askConfirmDeleteSlot,
    assignMode,
    backupFilter,
    backups,
    batteryModalDate,
    calendarFile,
    calendarMonthISO,
    candidates,
    changeMonth,
    clearSlotAssignment,
    cloudStatus,
    confirmDialog,
    copyDayStructure,
    copyModalDate,
    copyRange,
    copyTodayTomorrowToChat,
    createLogAndBackup,
    currentMonthInfo,
    currentTelegramId,
    customSlotTitle,
    darkMode,
    dayFilterMode,
    detail,
    executeRecalculateRange,
    explain,
    fairnessMetrics,
    fillEmptyDaysInMonth,
    filteredStatsList,
    fixed,
    formatRuDate,
    getAssignmentWarnings,
    getMember,
    getName,
    goToToday,
    guide,
    handleAddCustomSlotToDay,
    handleAssignMember,
    haptic,
    help,
    inAbsence,
    install,
    isUserAdmin,
    jumpToMember,
    labelFor,
    lastUndo,
    localStorage,
    logs,
    maxShiftsPerWeek,
    maxSum,
    members,
    mine,
    modalSlot,
    mode,
    modeSet,
    monthHoleCount,
    newTplCount,
    newTplTitle,
    noteModalDate,
    noteText,
    notify,
    offer,
    loaded,
    offline,
    offset,
    peak,
    conflict,
    discardDraft,
    exportDraft,
    pendingSync,
    pick,
    plan,
    protectRestDay,
    pullFromCloudNow,
    pushToCloudNow,
    quickViewDate,
    recalcConfirm,
    recalcModalOpen,
    recalcRange,
    reminder,
    removeAbsence,
    replaceWithBestCandidate,
    replaceWithRandomLeastLoaded,
    resetAllData,
    restoreBackupSnapshot,
    rows,
    runBuiltInUnitTests,
    saveDayNote,
    savePlan,
    schedules,
    searchOpen,
    selectedDayISO,
    setAbsenceForm,
    setAbsenceModalMember,
    setAddSlotDate,
    setAssignMode,
    setBackupFilter,
    setBatteryModalDate,
    setConfirmDialog,
    setCopyModalDate,
    setCopyRange,
    setCustomSlotTitle,

    setDayFilterMode,
    setMaxShiftsPerWeek,
    setMembers,
    setModalSlot,
    setNewTplCount,
    setNewTplTitle,
    setNoteModalDate,
    setNoteText,
    setPlan,
    setQuickViewDate,
    setRecalcConfirm,
    setRecalcModalOpen,
    setRecalcRange,
    setSearchOpen,
    setSelectedDayISO,
    setShowOnlyUnassigned,
    setStatCustomFrom,
    setStatCustomTo,
    setStatDateScope,
    setStatSearch,
    setStatSortBy,
    setStatSquadFilter,
    setStatTaskFilter,
    setTab,
    setTaskTemplates,
    setWaiting,
    shift,
    showOnlyUnassigned,
    showToast,
    start,
    statCustomFrom,
    statCustomTo,
    statDateScope,
    statSearch,
    statSortBy,
    statSquadFilter,
    statTaskFilter,
    tab,
    taskTemplates,
    testResults,
    toast,
    todayISO,
    tomorrowISO,
    toggle,
    toggleBatteryDutyMember,
    totals,
    undoLastAction,
    unlockAdminAccess,
    upcoming,
    value,
    visibleDays,
    waiting,
    warnFor,
    who,
  };
}
