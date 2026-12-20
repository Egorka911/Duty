// A successful write can lose its HTTP response. JSONB can reorder object keys.
export function sameSnapshot(a, b) {
  const canonical = (value) =>
    JSON.stringify(value, (_, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, v[k]]),
          )
        : v,
    );
  return canonical(a) === canonical(b);
}

// Merge disjoint edits only. Duty assignments have rest/weekly dependencies.
export function mergeIndependent(base, local, remote) {
  if (!base?.schedules || !remote?.schedules || !local?.schedules) return null;
  const schedules = { ...remote.schedules };
  const touched = (s) =>
    Object.keys({ ...base.schedules, ...s.schedules }).filter(
      (k) => !sameSnapshot(base.schedules[k], s.schedules[k]),
    );
  const mine = touched(local),
    theirs = touched(remote);
  if (!mine.length || !theirs.length || mine.some((d) => theirs.includes(d)))
    return null;
  const core = (s) =>
    Object.fromEntries(
      Object.entries(s).filter(
        ([k]) => !["schedules", "logs", "backups"].includes(k),
      ),
    );
  if (
    !sameSnapshot(core(base), core(remote)) ||
    !sameSnapshot(core(base), core(local))
  )
    return null;
  const duties = (d) => [d?.slots || [], d?.batteryDutyIds || []];
  if (
    mine.some(
      (k) =>
        !sameSnapshot(duties(base.schedules[k]), duties(local.schedules[k])),
    ) &&
    theirs.some(
      (k) =>
        !sameSnapshot(duties(base.schedules[k]), duties(remote.schedules[k])),
    )
  )
    return null;
  for (const d of mine) {
    if (!local.schedules[d]) return null;
    schedules[d] = local.schedules[d];
  }
  const combine = (field, limit) =>
    [
      ...(local[field] || []).filter(
        (x) => !(base[field] || []).some((y) => y.id === x.id),
      ),
      ...(remote[field] || []),
    ].slice(0, limit);
  return {
    ...remote,
    schedules,
    logs: combine("logs", 100),
    backups: combine("backups", 8),
  };
}
