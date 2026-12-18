const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
function load(file) {
  const mod = { exports: {} };
  const code = buildSync({
    entryPoints: ["supabase/functions/" + file],
    bundle: true,
    platform: "node",
    write: false,
  }).outputFiles[0].text;
  new Function("module", "exports", code)(mod, mod.exports);
  return mod.exports;
}
(async () => {
  const { actions } = load("_shared/actions.ts");
  const day = "2026-12-19",
    task = { kind: "task", title: "Test", id: "t", memberId: "a" };
  const row = {
    updated_at: new Date().toISOString(),
    state_json: {
      members: [{ id: "a" }, { id: "b" }],
      schedules: { [day]: { slots: [], planner: [task] } },
    },
  };
  const ctx = {
    room: "test",
    acl: "acl",
    user: { id: "2" },
    account: { status: "approved", member_id: "a", duty_role: "cadet" },
    reply: (n) => n,
    base: row.updated_at,
    action: "respond",
    input: { kind: "task", id: "t", date: day, stage: "active" },
    db: async (path, method, payload) => {
      if (!method) return [row];
      if (method === "PATCH") {
        assert.ok(path.includes(encodeURIComponent(row.updated_at)));
        Object.assign(row, payload);
        return [row];
      }
    },
  };
  for (const action of ["history", "bind"])
    assert.equal(await actions({ ...ctx, action }), 403);
  assert.equal(
    await actions({ ...ctx, account: { ...ctx.account, member_id: "b" } }),
    400,
  );
  assert.equal(await actions(ctx), 200);
  assert.equal(await actions(ctx), 409);
  assert.equal(row.state_json.schedules[day].planner[0].stage, "active");
  const { special } = load("_shared/limits.mjs");
  assert.equal(special("2026-12-19"), "weekend");
  assert.equal(special("2026-12-21"), "weekday");
  let cursor, previous = true, advanced, handle,
    calls = 0,
    blocked = false,
    disabled = false;
  const claims = new Set();
  global.Deno = {
    env: {
      get: (k) => (k === "SUPABASE_URL" ? "https://local.invalid" : "fixture"),
    },
    serve: (f) => (handle = f),
  };
  global.fetch = async (url, opts) => {
    if (url.includes("telegram.org")) {
      calls++;
      if (blocked) return Response.json(
        { ok: false, description: "Bad Request: chat not found" },
        { status: blocked },
      );
      assert.equal(JSON.parse(opts.body).chat_id, "2");
      return Response.json({ ok: true });
    }
    if (url.includes("duty_access") && opts.method === "PATCH") {
      assert.equal(new URL(url).searchParams.get("notify_room"), "eq.fixture");
      advanced = JSON.parse(opts.body).last_history_id;
      if (JSON.parse(opts.body).notify === false) disabled = true;
      return Response.json([]);
    }
    if (url.includes("duty_access"))
      return Response.json([{ telegram_id: 2, member_id: "a", last_history_id:cursor }]);
    if (url.includes("duty_delivery")) {
      const id = JSON.parse(opts.body).event_key;
      if (claims.has(id)) return Response.json([]);
      claims.add(id);
      return Response.json([{}]);
    }
    if (url.includes("select=snapshot") && cursor) {
      assert.ok(url.includes("room_code=eq.fixture"));
      assert.ok(url.includes("id=lte.2&order=id.desc&limit=1"));
      if (!previous) return Response.json([]);
    }
    if (url.includes("id=lt.") || url.includes("id=lte."))
      return Response.json([{ snapshot: { schedules: {} } }]);
    return Response.json([
      { id: 3, created_at: new Date().toISOString(), snapshot: row.state_json },
    ]);
  };
  load("duty-notify/index.ts");
  const invoke = (secret) =>
    handle(
      new Request("https://local.invalid", {
        method: "POST",
        headers: { "x-duty-secret": secret },
      }),
    );
  assert.equal((await invoke("")).status, 403);
  assert.equal((await invoke("fixture")).status, 200);
  assert.ok(calls > 0);
  const before = calls;
  assert.equal((await invoke("fixture")).status, 200);
  assert.equal(calls, before);
  claims.clear();
  cursor = 2;
  for (previous of [true,false]) {
    claims.clear();
    advanced = undefined;
    assert.equal((await invoke("fixture")).status, 200);
    assert.equal(advanced, 3);
    assert.ok([...claims].some(k => k.includes(previous ? "/task/" : "/schedule/3")));
  }
  for (blocked of [403,400]) {
    claims.clear();
    disabled = false;
    const start = calls;
    await invoke("fixture");
    assert.ok(disabled);
    assert.equal(calls, start + 1);
  }
  console.log(
    "Server: scoped changes, stale versions, private scheduler and Telegram deduplication OK",
  );
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
