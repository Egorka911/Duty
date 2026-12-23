import { AlpineIcon } from "./AlpineIcons";
import { Activity, Outlook, Tools } from "./Insights";
import { storage } from "./storage";
import { useWidget } from "./useWidget";
import { Planner } from "./Planner";
import {
  Mark,
  Refraction,
  Atmosphere,
  Splash,
  Shimmer,
  useFlights,
} from "./MotionKit";
import { Gate } from "./Access";
import { ink, useDirection, revealTheme } from "./effects";
import React, { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { motion as M, MotionConfig, AnimatePresence } from "motion/react";
import {
  CalendarDays,
  ChartNoAxesCombined,
  NotebookTabs,
  SlidersHorizontal,
  Archive as Box,
  Sun,
  Moon,
  Search,
  Undo2,
  Copy,
  House,
} from "lucide-react";
import { useDuty } from "./useDuty";
import { Home, Balance, spring } from "./Home";
import Calendar from "./Calendar";
import Stats from "./Stats";
import Rules from "./Rules";
import Archive from "./Archive";
import Dialogs from "./Dialogs";
import Notices from "./Notices";
const tabs = [
  ["TODAY", "Сегодня", House],
  ["SCHEDULE", "Календарь", CalendarDays],
  ["PLANNER", "План", NotebookTabs],
  ["STATS", "Нагрузки", ChartNoAxesCombined],
  ["TASKS", "Правила", SlidersHorizontal],
  ["CLOUD", "Архив", Box],
] as const;
function App({ initialAccess = null }) {
  const m = useDuty(initialAccess);
  const [alpine, setAlpine] = React.useState(() => storage.getItem("dutyLook") !== "classic");
  function chooseLook(enabled: boolean) {
    setAlpine(enabled);
    storage.setItem("dutyLook", enabled ? "alpine" : "classic");
  }
  const [compact, toggle] = React.useState(
    storage.getItem("compact41") === "1",
  );
  const [order, reorder] = React.useState<string[]>(() => {
    const ids = tabs.map((t) => String(t[0]));
    return Array.from(
      new Set([
        ...(storage.getItem("nav41") || "")
          .split(",")
          .filter((k) => ids.includes(k)),
        ...ids,
      ]),
    );
  });
  useEffect(() => {
    storage.setItem("nav41", order.join(","));
    storage.setItem("compact41", compact ? "1" : "0");
  }, [order, compact]);
  useWidget(m);
  useFlights(m.schedules);
  const [hour, setHour] = React.useState(new Date().getHours());
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), 30000);
    return () => clearInterval(timer);
  }, []);
  const touch = useRef([0, 0]);
  const direction = useDirection(tabs.findIndex(([id]) => id === m.tab));
  const monthDirection = useDirection(m.calendarMonthISO);
  const ready =
    !m.waiting &&
    (!m.offline ||
      m.pendingSync ||
      m.loaded ||
      Object.keys(m.schedules).length > 0);
  const sync = m.cloudStatus.includes("инхронизирован");
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [m.tab]);
  return (
    <MotionConfig reducedMotion="user">
      <div
        data-theme={m.theme}
        data-look={alpine ? "alpine" : "classic"}
        data-compact={compact}
        data-sky={
          hour < 6 || hour >= 22
            ? "night"
            : hour < 11
              ? "dawn"
              : hour < 17
                ? "day"
                : "dusk"
        }
        className={m.darkMode ? (m.oled ? "dark oled" : "dark") : "light"}
      >
        <Refraction />
        <Atmosphere />
        <main className="shell" onPointerDownCapture={ink}>
          <Notices {...m} />
          <div className="cap">
            <header className="mast">
              <div>
                <Mark />
                <h1>Duty</h1>
                <div className="state">
                  <i className={sync || DEMO ? "online" : ""} />
                  <span>
                    {sync
                      ? "Синхронизировано"
                      : m.cloudStatus.replace(/^[^А-Яа-яё]+/u, "")}
                  </span>
                  {!DEMO &&
                    (m.isUserAdmin ? (
                      <b>Редактор</b>
                    ) : (
                      <button onClick={m.unlockAdminAccess}>Просмотр</button>
                    ))}
                </div>
              </div>
              <div className="topbuttons">
                <button
                  disabled={!ready}
                  title="Скопировать сводку в чат"
                  aria-label="Скопировать сводку в чат"
                  onClick={m.copyTodayTomorrowToChat}
                >
                  {alpine ? <AlpineIcon name="copy" /> : <Copy />}
                </button>
                <button
                  title="Поиск"
                  aria-label="Поиск"
                  onClick={() => m.setSearchOpen(true)}
                >
                  {alpine ? <AlpineIcon name="search" /> : <Search />}
                </button>
                <button
                  title="Тема"
                  aria-label="Сменить тему"
                  onClick={(e) =>
                    revealTheme(e, () =>
                      m.setTheme(m.darkMode ? "Arctic" : "Midnight"),
                    )
                  }
                >
                  <span key={String(m.darkMode)} className="theme-icon">
                    {alpine ? <AlpineIcon name={m.darkMode ? "sun" : "moon"} /> : m.darkMode ? <Sun /> : <Moon />}
                  </span>
                </button>
              </div>
            </header>
            {ready && m.tab !== "TODAY" && m.tab !== "PLANNER" && (
              <Balance model={m} />
            )}
          </div>
          {ready && <Activity m={m} />}
          {m.isUserAdmin && m.lastUndo && (
            <button className="undo2" onClick={m.undoLastAction}>
              <Undo2 size={17} />
              Отменить последнее изменение
            </button>
          )}
          {m.waiting ? (
            <Shimmer />
          ) : !ready &&
            !Object.keys(m.schedules).length &&
            m.tab === "TODAY" ? (
            <div className="panel">
              Не удалось загрузить расписание.
              <br />
              <button
                className="pill"
                onClick={() => {
                  m.setWaiting(true);
                  m.pullFromCloudNow();
                }}
              >
                Повторить
              </button>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <M.div
                key={m.tab}
                initial={{ opacity: 0, x: direction * 32, scale: 0.965 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  scale: 0.978,
                  x: -16 * direction,
                  transition: { duration: 0.125 },
                }}
                transition={{ duration: 0.37, ease: [0.16, 0.85, 0.25, 1] }}
              >
                {m.tab === "TODAY" && <Home model={m} alpine={alpine} chooseLook={chooseLook} />}
                {m.tab === "SCHEDULE" && (
                  <M.div
                    key={m.calendarMonthISO}
                    initial={{ opacity: 0.25, x: monthDirection * 42 }}
                    transition={{ duration: 0.26, ease: "easeOut" }}
                    animate={{ opacity: 1, x: 0 }}
                    className="calendarPage"
                    onTouchStart={(e) => {
                      touch.current = [
                        e.touches[0].clientX,
                        e.touches[0].clientY,
                      ];
                    }}
                    onTouchEnd={(e) => {
                      const x = e.changedTouches[0].clientX - touch.current[0],
                        y = e.changedTouches[0].clientY - touch.current[1];
                      if (Math.abs(x) > 75 && Math.abs(x) > Math.abs(y) * 2)
                        m.changeMonth(x < 0 ? 1 : -1);
                    }}
                  >
                    <Calendar {...m} />
                  </M.div>
                )}
                {m.tab === "PLANNER" && <Planner model={m} />}
                {m.tab === "STATS" && (
                  <>
                    <Outlook m={m} />
                    <Stats {...m} />
                  </>
                )}
                {m.tab === "CLOUD" && (
                  <>
                    <Tools
                      tabs={tabs}
                      order={order}
                      reorder={reorder}
                      compact={compact}
                      toggle={toggle}
                    />
                    <Archive {...m} />
                  </>
                )}
                {m.tab === "TASKS" && m.isUserAdmin && <Rules {...m} />}
              </M.div>
            </AnimatePresence>
          )}
          <Dialogs {...m} />
          <nav className="dock">
            {[...tabs]
              .sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
              .filter(([id]) => id !== "TASKS" || m.isUserAdmin)
              .map(([id, label, Icon]) => (
                <M.button
                  key={id}
                  aria-current={id === m.tab ? "page" : undefined}
                  whileTap={{ scale: 0.91 }}
                  onClick={() => {
                    m.haptic();
                    m.setTab(id);
                  }}
                >
                  {id === m.tab && (
                    <M.span layoutId="activeTab" transition={spring} />
                  )}
                  {alpine ? <AlpineIcon name={id} key={id === m.tab ? "active" : "idle"} /> : <Icon key={id === m.tab ? "active" : "idle"} />}
                  <b>{label}</b>
                </M.button>
              ))}
          </nav>
        </main>
      </div>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(
  <>
    <Splash />
    {DEMO ? (
      <App />
    ) : (
      <Gate>
        <App />
      </Gate>
    )}
  </>,
);
