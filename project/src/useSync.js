import { useEffect, useRef, useState } from "react";
import {
  SUPA_URL,
  SUPA_KEY,
  ROOM_CODE,
  tg,
  currentTelegramId,
} from "./connection";
import { storage } from "./storage";

import { mergeIndependent, sameSnapshot } from "./merge";
export function useSync(p) {
  const {
    members,
    taskTemplates,
    schedules,
    logs,
    backups,
    revision,
    setLastUndo,
    setCloudStatus: status,
    setWaiting,
    setOffline,
    setPendingSync,
  } = p;
  const key = "duty21." + ROOM_CODE + "." + currentTelegramId;
  const [isUserAdmin, grant] = useState(DEMO);
  const [profile, identify] = useState(null);
  const [volatile, setVolatile] = useState(false);
  const [conflict, mark] = useState(false);
  const snapshot = useRef({}),
    canMerge = useRef(false);
  const draft = useRef(undefined),
    version = useRef(""),
    busy = useRef(false),
    authorized = useRef(DEMO),
    blocked = useRef(false);
  if (draft.current === undefined) {
    try {
      const value = JSON.parse(storage.getItem(key) || "null");
      draft.current =
        value?.base &&
        value.state?.schedules &&
        Array.isArray(value.state.members)
          ? value
          : null;
    } catch {
      draft.current = null;
    }
  }
  function apply(st) {
    if (!st?.schedules || !Array.isArray(st.members))
      throw Error("Invalid snapshot");
    snapshot.current = st;
    canMerge.current = true;
    const next = Object.fromEntries(
      Object.entries(st.schedules).map(([d, v]) => [
        d,
        {
          ...v,
          slots: v.slots || [],
          batteryDutyIds: [...new Set(v.batteryDutyIds || [])],
        },
      ]),
    );
    revision.current++;
    setLastUndo(null);
    p.setHub?.(st.hub || {});
    p.setMembers(st.members);
    p.setSchedules(next);
    p.setLoaded?.(true);
    if (Array.isArray(st.taskTemplates)) p.setTaskTemplates(st.taskTemplates);
    p.setLogs(
      [...new Map((st.logs || []).map((l) => [l.id, l])).values()].slice(
        0,
        100,
      ),
    );
    p.setBackups(st.backups || []);
  }
  const request = (body) =>
    fetch(
      SUPA_URL +
        (window.DutyNative
          ? "/functions/v1/duty-mobile"
          : "/functions/v1/duty-access"),
      {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPA_KEY },
        body: JSON.stringify({
          action: "save",
          ...body,
          initData: tg?.initData,
          session: window.DutyNative?.token(),
        }),
        signal: AbortSignal.timeout?.(16000),
      },
    );
  const volatileDraft = useRef(false);
  function persist(item) {
    draft.current = item;
    const ok = storage.setItem(key, JSON.stringify(item));
    volatileDraft.current = !ok && !!item;
    setVolatile(!ok && !!item);
    setPendingSync(!!item);
  }
  async function flush() {
    if (!authorized.current || busy.current || blocked.current) return false;
    busy.current = true;
    try {
      while (draft.current) {
        const item = draft.current;
        status("Сохранение…");
        const result = await request(item);
        let saved;
        if (result.status === 409) {
          const check = await request({ action: "read" });
          if (!check.ok) throw Error();
          const [remote] = await check.json();
          if (remote?.updated_at && sameSnapshot(item.state, remote.state_json))
            saved = remote;
          else {
            const merged =
              canMerge.current &&
              draft.current === item &&
              item.base === version.current &&
              !item.rebased &&
              remote?.updated_at &&
              mergeIndependent(snapshot.current, item.state, remote.state_json);
            if (merged) {
              apply(merged);
              version.current = remote.updated_at;
              snapshot.current = remote.state_json;
              persist({
                base: remote.updated_at,
                state: merged,
                rebased: true,
              });
              continue;
            }
            blocked.current = true;
            mark(true);
            status("График изменён на другом устройстве");
            return false;
          }
        }
        if (result.status === 401 || result.status === 403) {
          grant(false);
          authorized.current = false;
          status(
            window.DutyNative
              ? "Войдите на телефоне повторно"
              : "Заново откройте приложение в Telegram",
          );
          if (
            window.DutyNative &&
            result.status === 401 &&
            !volatileDraft.current
          ) {
            window.DutyNative.clear();
            location.reload();
          }
          return false;
        }
        if (!saved && !result.ok) throw Error();
        saved ??= await result.json();
        if (!saved.updated_at) throw Error();
        version.current = saved.updated_at;
        snapshot.current = item.state;
        canMerge.current = true;
        persist(
          draft.current === item
            ? null
            : { ...draft.current, base: version.current },
        );
      }
      setOffline(false);
      status("Синхронизировано");
      return true;
    } catch {
      setOffline(true);
      status("Ожидание сети");
      return false;
    } finally {
      busy.current = false;
    }
  }
  async function pushToCloudNow(overrides = {}) {
    if (!isUserAdmin) return false;
    if (!Object.keys(overrides).length) return DEMO || pullFromCloudNow();
    revision.current++;
    if (
      !overrides.undo &&
      (overrides.hub ||
        overrides.members ||
        overrides.taskTemplates ||
        overrides.schedules)
    ) {
      // Before the first shared limit, each device could have a different default.
      const firstLimit =
        p.hub?.rules?.weekly == null && overrides.hub?.rules?.weekly != null;
      const hub = firstLimit
        ? { ...p.hub, rules: { ...p.hub?.rules, weekly: p.maxShiftsPerWeek } }
        : p.hub;
      setLastUndo({ members, taskTemplates, schedules, hub });
    }
    if (DEMO) {
      status("Демо · сохранено локально");
      return true;
    }
    const state = {
      ...snapshot.current,
      members,
      taskTemplates,
      schedules,
      logs,
      backups,
    };
    for (const k of [
      "members",
      "taskTemplates",
      "schedules",
      "logs",
      "backups",
    ])
      if (overrides[k] != null) state[k] = overrides[k];
    // The legacy protocol does not understand team data. Preserve it verbatim.
    if (profile?.role) Object.assign(state, { hub: overrides.hub ?? p.hub });
    persist({ base: draft.current?.base || version.current, state });
    return flush();
  }
  const initial = useRef(p.initialAccess);
  const queued = useRef(false),
    loading = useRef(false),
    scope = useRef("");
  async function pullFromCloudNow(silent = false, discard = false) {
    if (DEMO) {
      setWaiting(false);
      status("Демо · тестовые данные");
      return;
    }
    if (busy.current) return;
    if (loading.current) {
      // A team action can finish while an older background read is in flight.
      if (!silent && !discard) queued.current = true;
      return;
    }
    loading.current = true;
    const rev = revision.current;
    try {
      let info = initial.current;
      initial.current = null;
      if (!info) {
        const auth = await request({ action: "status" });
        if (auth.status === 401 || auth.status === 403) {
          grant(false);
          authorized.current = false;
          if (volatileDraft.current) {
            status("Сохраните черновик перед повторным входом");
            return;
          }
          if (window.DutyNative) window.DutyNative.clear();
          return location.reload();
        }
        if (!auth.ok) throw Error();
        info = await auth.json();
      }
      const nextScope = JSON.stringify([info.status, info.role, info.memberId]);
      if (scope.current && scope.current !== nextScope) {
        // Drop stale role-specific data even when the schedule version has not changed.
        location.reload();
        return;
      }
      scope.current = nextScope;
      identify(info);
      const role = info.status;
      authorized.current = role === "owner";
      if (!authorized.current && role !== "approved") return location.reload();
      if (!authorized.current) grant(false);
      else if (draft.current?.base) grant(true);
      if (draft.current && !discard && authorized.current) {
        if (!version.current) {
          apply(draft.current.state);
          canMerge.current = false;
          version.current = draft.current.base;
        }
        await flush();
        return;
      }
      const r = await request({ action: "read" });
      if (r.status === 403 || r.status === 401) return location.reload();
      if (!r.ok) throw Error();
      const row = (await r.json())[0];
      if (rev !== revision.current || busy.current) return;
      if (!row?.updated_at) throw Error();
      grant(authorized.current);
      if (discard || version.current !== row.updated_at) {
        apply(row.state_json);
        version.current = row.updated_at;

        if (discard) {
          persist(null);
          mark(false);
          blocked.current = false;
        }
      }
      setOffline(false);
      status("Синхронизировано");
    } catch {
      setOffline(true);
      status("Автономный режим");
    } finally {
      loading.current = false;
      if (queued.current) {
        queued.current = false;
        void pullFromCloudNow(true);
      }
      setWaiting(false);
    }
  }
  function exportDraft() {
    if (window.DutyNative?.download) {
      const reader = new FileReader();
      reader.onload = () =>
        window.DutyNative.download("Duty-draft.json", reader.result);
      reader.readAsDataURL(
        new Blob([JSON.stringify(draft.current)], { type: "application/json" }),
      );
      return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(draft.current)], { type: "application/json" }),
    );
    link.download = "Duty-draft.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }
  function discardDraft() {
    if (
      confirm(
        "Загрузить общий график и удалить местный черновик? Сначала можно скачать копию.",
      )
    )
      return pullFromCloudNow(false, true);
  }
  useEffect(() => {
    pullFromCloudNow();
    if (DEMO) return;
    const refresh = () => pullFromCloudNow(true);
    const interval = setInterval(refresh, 60000);
    const visible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", refresh);
    };
  }, []);
  return {
    pushToCloudNow,
    pullFromCloudNow,
    isUserAdmin,
    profile,
    volatile,
    version,
    request,
    conflict,
    discardDraft,
    exportDraft,
  };
}
