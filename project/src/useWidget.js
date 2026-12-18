import { useEffect, useState } from "react";
import { addDaysISO } from "./dates";
import { classes, intervals } from "../supabase/functions/_shared/day.mjs";
export function useWidget(m) {
  const [lock, refresh] = useState(0);
  useEffect(() => {
    const run = () => refresh((n) => n + 1);
    window.addEventListener("duty-lock", run);
    return () => window.removeEventListener("duty-lock", run);
  }, []);
  const id = m.actor.memberId;
  useEffect(() => {
    if (!window.DutyNative?.widget || m.waiting || m.offline || m.pendingSync)
      return;
    const lines = Array.from({ length: 8 }, (_, i) => {
      const date = addDaysISO(m.todayISO, i),
        day = m.schedules[date];
      const tasks = day?.planner?.filter(
        (x) => x.kind === "task" && !x.done && x.memberId === id,
      ).length;
      const clean = (s) => s.replace(/[|\r\n]/g, " ").slice(0, 205);
      return [
        date,
        clean(
          intervals(day, m.schedules[addDaysISO(date, -1)], id, m.hub.rules)
            .map((s) =>
              [s.continued ? "До " + s.end : s.start, s.title]
                .filter(Boolean)
                .join(" "),
            )
            .join(", "),
        ),
        clean(
          classes(day)
            .map((l) => l.start + " " + l.title + " · " + l.place)
            .join("   /   "),
        ),
        tasks || 0,
      ].join("|");
    });
    window.DutyNative.widget(lines.join("\n"));
  }, [
    lock,
    m.todayISO,
    id,
    m.schedules,
    m.hub.rules,
    m.waiting,
    m.offline,
    m.pendingSync,
  ]);
}
