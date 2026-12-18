const memory = {};
const transient = (k) =>
  DEMO
    ? false
    : /^bat_v(11|12)_(members|templates|schedules|logs|backups)$/.test(k);
const prefix = DEMO ? "dutyExample2_" : "";
/** @type {Record<string,any>} */
export const storage = new Proxy(
  {
    getItem(k) {
      if (transient(k)) return memory[k];
      try {
        return window.localStorage.getItem(prefix + k) ?? memory[k];
      } catch {
        return memory[k];
      }
    },
    setItem(k, v) {
      memory[k] = String(v);
      if (transient(k)) return true;
      try {
        window.localStorage.setItem(prefix + k, String(v));
        return true;
      } catch {
        return false;
      }
    },
  },
  {
    get: (t, k) => (k in t ? t[k] : t.getItem(k)),
    set(t, k, v) {
      t.setItem(k, v);
      return true;
    },
  },
);
export function readJSON(raw, fallback) {
  if (!raw) return fallback;
  try {
    const v = JSON.parse(raw);
    if (
      Array.isArray(fallback)
        ? Array.isArray(v) && v.every((x) => x && typeof x === "object")
        : v &&
          typeof v === "object" &&
          !Array.isArray(v) &&
          Object.values(v).every((day) => day && Array.isArray(day.slots))
    )
      return v;
  } catch {}
  try {
    storage.setItem("duty_bad_" + Date.now(), raw);
  } catch {}
  return fallback;
}
