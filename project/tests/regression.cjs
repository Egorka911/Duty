const esbuild = require(process.cwd() + "/node_modules/esbuild");
const path = require("path");
(async () => {
  const result = await esbuild.build({
    entryPoints: ["src/useDuty.jsx"],
    bundle: true,
    platform: "node",
    write: false,
    define: { DEMO: "true" },
    plugins: [
      {
        name: "mock",
        setup(b) {
          b.onResolve({ filter: /^\.\/connection$/ }, () => ({
            path: path.resolve("src/sandbox.js"),
          }));
          b.onResolve({ filter: /^react$/ }, () => ({
            path: "react",
            namespace: "mock",
          }));
          b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
            contents: "module.exports=globalThis.hooks;",
          }));
        },
      },
    ],
  });
  let state = [],
    n = 0;
  const run = (f) => (typeof f === "function" ? f() : f);
  global.hooks = {
    useEffect: () => {},
    useMemo: (f) => f(),
    useRef: (x) => {
      let i = n++;
      return (state[i] ??= { current: x });
    },
    useState(x) {
      let i = n++;
      if (!(i in state)) state[i] = run(x);
      return [
        state[i],
        (f) => {
          state[i] = typeof f === "function" ? f(state[i]) : f;
        },
      ];
    },
  };
  const box = { exports: {} };
  new Function("module", "exports", result.outputFiles[0].text)(
    box,
    box.exports,
  );
  const { useDuty } = box.exports;
  let stored = {};
  global.window = {
    localStorage: { getItem: (k) => stored[k.replace("dutyExample2_", "")] },
  };
  const view = () => {
    n = 0;
    return useDuty();
  };
  const d = view().todayISO;
  const slots = [
    { id: "a", title: "A", memberId: "test0" },
    { id: "b", title: "B", memberId: "test1" },
  ];
  const reset = () => {
    state = [];
    stored.bat_v12_schedules = JSON.stringify({
      [d]: { date: d, slots, batteryDutyIds: ["test2"] },
    });
    stored.bat_v12_logs = JSON.stringify(
      Array.from({ length: 100 }, (_, id) => ({ id })),
    );
    return view();
  };
  const assert = require("node:assert/strict");
  global.confirm = () => true;
  for (const limit of [0, 2]) {
    stored.bat_v12_maxweek = String(limit);
    reset().setMaxShiftsPerWeek(3);
    assert.equal(view().maxShiftsPerWeek, 3);
    view().undoLastAction();
    assert.equal(view().maxShiftsPerWeek, limit);
    assert.equal(view().hub.rules.weekly, limit);
    view().setMaxShiftsPerWeek(4);
    view().undoLastAction();
    assert.equal(view().maxShiftsPerWeek, limit);
  }
  delete stored.bat_v12_maxweek;
  const activity = {
    swaps: [{ id: "x", status: "pending" }, { id: "y", status: "agreed" }],
    acks: { [d + "/a"]: { who: "test0" } },
  };
  const shared = { posts: [{ title: "Тест" }], rules: { weekly: 3 } };
  const hub = { ...activity, ...shared };
  reset().commit("Test", { hub });
  view().resetAllData();
  view().confirmDialog.onConfirm();
  assert.deepEqual(view().hub, { ...shared, swaps: [], acks: {} });
  const backup = view().backups[0];
  assert.deepEqual(backup.scheduleActivity, activity);
  view().undoLastAction();
  assert.deepEqual(view().hub, hub);
  assert.deepEqual(view().schedules[d].slots, slots);
  view().resetAllData();
  view().confirmDialog.onConfirm();
  view().restoreBackupSnapshot(backup);
  view().confirmDialog.onConfirm();
  assert.deepEqual(view().hub, hub);
  assert.deepEqual(view().schedules[d].slots, slots);
  console.log("Weekly limit undo, reset, undo reset and restore OK");
  let m = reset();
  m.setStatTaskFilter("BATTERY");
  m = view();
  assert.deepEqual(m.totals[3], { n: 5, sum: 1 });
  m = reset();
  m.setModalSlot({ date: d, slot: slots[0] });
  view().handleAssignMember("test3");
  m = view();
  assert.equal(m.plan.blocks.length, 0);
  m.savePlan();
  m = view();
  assert.equal(m.logs[0].type, "ASSIGNMENT");
  assert.match(m.logs[0].details, /→/);
  assert.equal(m.backups[0].type, "ASSIGNMENT");
  m.resetAllData();
  view().confirmDialog.onConfirm();
  m = view();
  assert.equal(Object.keys(m.schedules).length, 0);
  assert.equal(m.logs.length, 0);
  m = reset();
  m.setMembers(
    m.members.map((x) => (x.id === "test1" ? { ...x, status: "SICK" } : x)),
  );
  m.setModalSlot({ date: d, slot: slots[0] });
  view().handleAssignMember("test3");
  assert.equal(view().plan.blocks.length, 0);
  assert.ok(view().plan.alerts.length);
  m = reset();
  m.setAbsenceModalMember(m.members[0]);
  m.setAbsenceForm({ from: "2026-12-24", to: "2026-12-18" });
  view().addAbsence();
  assert.equal(view().members[0].absences.length, 0);
  m = reset();
  m.setCopyModalDate(d);
  m.setCopyRange({ from: "2026-12-24", to: "2026-12-18" });
  view().applyCopyDayStructure();
  assert.equal(view().logs[0].id, 0);
  stored.bat_v12_schedules = "{";
  state = [];
  assert.ok(view().schedules);
  console.log(
    "Demo: workload, replacement, reset, absence, date validation, cache OK",
  );
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
