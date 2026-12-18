const assert = require("node:assert/strict"),
  c = require("node:crypto");
const { privateKey, publicKey } = c.generateKeyPairSync("ed25519");
const hex = publicKey
  .export({ format: "der", type: "spki" })
  .subarray(-32)
  .toString("hex");
function signed(id, age = 0, bot = 88) {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000) - age),
    user: JSON.stringify({ id, first_name: "Тест" }),
  });
  const msg =
    bot + ":WebAppData\n" + [...params].map(([k, v]) => k + "=" + v).join("\n");
  params.set(
    "signature",
    c.sign(null, Buffer.from(msg), privateKey).toString("base64url"),
  );
  return params.toString();
}
let handle,
  version = "2026-12-01T10:00:00Z",
  users = { 1: { status: "approved", is_editor: true } };
global.Deno = {
  env: { get: (k) => "https://local.invalid" },
  serve: (f) => (handle = f),
};
global.fetch = async (url, { method, body }) => {
  const u = new URL(url),
    id = u.searchParams.get("telegram_id")?.slice(3);
  const json = Response.json;
  if (u.pathname.endsWith("config_v21")) return json([{ bot_id: "88" }]);
  if (u.pathname.endsWith("access_v21")) {
    if (method === "POST") {
      let r = JSON.parse(body);
      users[r.telegram_id] = { status: "pending", is_editor: false };
      return json([]);
    }
    if (method === "PATCH") {
      if (JSON.parse(body).member_id === "used")
        return json({ code: "23505" }, { status: 409 });
      if (users[id].is_editor) return json([]);
      users[id].status = JSON.parse(body).status;
    }
    return json(id ? (users[id] ? [users[id]] : []) : []);
  }
  if (method === "PATCH") {
    if (u.searchParams.get("updated_at") !== "eq." + version) return json([]);
    version = JSON.parse(body).updated_at;
  }
  return json([
    {
      updated_at: version,
      state_json: { members: u.searchParams.get("select")==="state_json" ? [{id:"used"}] : [], schedules: {}, backups: [1], logs: [1] },
    },
  ]);
};
const script = require("esbuild").buildSync({
  entryPoints: ["supabase/functions/duty-access/index.ts"],
  platform: "node",
  bundle: true,
  write: false,
}).outputFiles[0].text;
new Function(
  script.replace(
    "e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d",
    hex,
  ),
)();
const call = (initData, action, args = {}) =>
  handle(
    new Request("https://local.invalid", {
      method: "POST",
      body: JSON.stringify({ initData, action, ...args }),
    }),
  );
(async () => {
  let admin = signed(1),
    viewer = signed(2);
  for (const raw of [
    "",
    signed(1, 3700),
    signed(1, 0, 45),
    admin + "&user=foo",
    admin.replace("user=", "user=B"),
  ])
    assert.equal((await call(raw, "read")).status, 401);
  assert.equal((await call(viewer, "read")).status, 403);
  assert.equal(
    (await (await call(viewer, "request")).json()).status,
    "pending",
  );
  assert.equal((await call(viewer, "read")).status, 403);
  const approve = { target: "2", decision: "approved" };
  assert.equal((await call(viewer, "decide", approve)).status, 403);
  assert.equal((await call(admin, "decide", approve)).status, 200);
  assert.equal((await call(admin, "bind", {
    input: {target:"2", memberId:"used", role:"cadet"}
  })).status, 409);
  assert.deepEqual(
    (await (await call(viewer, "read")).json())[0].state_json.logs,
    [],
  );
  const save = {
    base: version,
    state: {
      members: [],
      schedules: {},
      logs: [],
      backups: [],
      taskTemplates: [],
    },
  };
  assert.equal((await call(viewer, "save", save)).status, 403);
  assert.equal((await call(admin, "save", save)).status, 200);
  assert.equal((await call(admin, "save", save)).status, 409);
  await call(admin, "decide", { target: "2", decision: "denied" });
  assert.equal((await call(viewer, "read")).status, 403);
  assert.equal(
    (await call(admin, "decide", { target: "1", decision: "denied" })).status,
    404,
  );
  console.log(
    "Telegram signature, expiry, bot, roles, approval, read, revocation, conflict OK",
  );
})();
