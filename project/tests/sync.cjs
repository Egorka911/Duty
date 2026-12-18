const assert = require("node:assert/strict");
const result = require("esbuild").buildSync({
  entryPoints: ["src/useSync.js"],
  bundle: true,
  platform: "node",
  external: ["react", "./connection"],
  write: false,
  define: { DEMO: "false" },
});
const box = { exports: {} },
  local = new Map();
global.window = {
  localStorage: {
    getItem: (k) => local.get(k),
    setItem: (k, v) => local.set(k, v),
  },
  addEventListener() {},
};
global.document = { addEventListener() {} };
let state = [],
  n = 0,
  effect;
const hooks = {
  useEffect: (f) => (effect = f),
  useRef: (x) => {
    let i = n++;
    return (state[i] ??= { current: x });
  },
  useState: (x) => {
    let i = n++;
    if (!(i in state)) state[i] = x;
    return [state[i], (v) => (state[i] = v)];
  },
};
const p = {
  revision: { current: 0 },
  schedules: {},
  members: [],
  logs: [],
  backups: [],
  taskTemplates: [],
};
for (const k of [
  "members",
  "schedules",
  "taskTemplates",
  "pendingSync",
  "offline",
  "waiting",
  "cloudStatus",
  "logs",
  "backups",
  "lastUndo",
])
  p["set" + k[0].toUpperCase() + k.slice(1)] = (v) => (p[k] = v);
new Function("module", "exports", "require", result.outputFiles[0].text)(
  box,
  box.exports,
  (k) =>
    k === "react"
      ? hooks
      : {
          tg: { initData: "fixture" },
          ROOM_CODE: "room",
          currentTelegramId: 7,
        },
);
const view = () => {
  n = 0;
  return box.exports.useSync(p);
};
let remote = {
    updated_at: "a",
    state_json: {
      members: [],
      schedules: { old: { slots: [] } },
      logs: Array.from({ length: 100 }, (_, id) => ({ id })),
    },
  },
  failure = true,
  sendCount = 0;
global.fetch = async (url, opts) => {
  if (!opts.body) return Response.json([remote]);
  const req = JSON.parse(opts.body);
  if (req.action === "status") return Response.json({ status: "owner" });
  if (req.action === "read") return Response.json([remote]);
  sendCount++;
  if (failure) throw Error();
  if (req.base !== remote.updated_at) return Response.json({}, { status: 409 });
  remote = { state_json: req.state, updated_at: "c" };
  return Response.json({ updated_at: remote.updated_at });
};
(async () => {
  await view().pullFromCloudNow();
  assert.ok(p.schedules.old);
  remote.updated_at = "b";
  remote.state_json.schedules = {};
  remote.state_json.logs.unshift({ id: "latest" });
  await view().pullFromCloudNow();
  assert.deepEqual(p.schedules, {});
  assert.equal(p.logs.length, 100);
  assert.equal(p.logs[0].id, "latest");
  const planner = [
    { id: "n", kind: "note", title: "Заметка" },
    { id: "t", kind: "task", title: "Книги", memberId: "a", done: true },
  ];
  const next = { today: { slots: [], note: "test", planner } };
  await view().pushToCloudNow({ schedules: next });
  assert.ok(p.pendingSync);
  failure = false;
  state = [];
  view();
  effect();
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(remote.state_json.schedules.today.note, "test");
  assert.deepEqual(remote.state_json.schedules.today.planner, planner);
  assert.deepEqual(p.schedules.today.planner, planner);
  assert.ok(!p.pendingSync);
  // Commit succeeds, but the reply is lost. A retry must not need manual recovery.
  const normal = global.fetch;
  global.fetch = async (...args) => {
    await normal(...args);
    remote.updated_at = "lost";
    throw Error("disconnected");
  };
  await view().pushToCloudNow({ schedules: next });
  assert.ok(p.pendingSync);
  global.fetch = normal;
  remote.state_json = Object.fromEntries(
    Object.entries(remote.state_json).reverse(),
  );
  await view().pullFromCloudNow();
  assert.ok(!view().conflict && !p.pendingSync);
  remote.updated_at = "other";
  await view().pushToCloudNow({ schedules: {} });
  assert.ok(view().conflict);
  assert.ok(p.pendingSync);
  const before = sendCount;
  await view().pullFromCloudNow();
  assert.equal(sendCount, before);
  assert.ok(remote.state_json.schedules.today);
  global.confirm = () => true;
  await view().discardDraft();
  assert.ok(!view().conflict && !p.pendingSync);
  console.log(
    "Sync: reset, full log, persistent draft, retry, conflict, recovery OK",
  );
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
