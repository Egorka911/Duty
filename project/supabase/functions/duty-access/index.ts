import { participantView } from "../_shared/team.mjs";
import { actions } from "../_shared/actions.ts";
import { identity } from "./auth.mjs";
const room = encodeURIComponent(Deno.env.get("DUTY_ROOM") || "demo_room");
const acl = "duty_access_v21";
const api = Deno.env.get("SUPABASE_URL") + "/rest/v1/",
  key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
async function db(path: string, method = "GET", body?: unknown) {
  const r = await fetch(api + path, {
    method,
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      Prefer:
        "return=representation" +
        (method === "POST" ? ",resolution=ignore-duplicates" : ""),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 409 && method === "PATCH" && path.startsWith(acl + "?") &&
      (await r.json().catch(() => null))?.code === "23505")
    throw new ProfileConflict();
  if (!r.ok) throw Error();
  return r.json();
}
class ProfileConflict extends Error {}
Deno.serve(async (req) => {
  const headers = {
    "Access-Control-Allow-Origin": (Deno.env.get("DUTY_ORIGIN")||"https://egorka911.github.io"),
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "apikey, content-type, authorization",
    "Cache-Control": "no-store",
  };
  const reply = (status: number, data: unknown = {}) =>
    Response.json(data, { status, headers });
  if (req.method === "OPTIONS") return reply(200);
  if (req.method !== "POST") return reply(405);
  try {
    const { action, input, initData, target, decision, base, state } =
      await req.json();
    if (typeof initData !== "string" || !initData || initData.length > 16384)
      return reply(401);
    const bot = (await db("duty_auth_config_v21?select=bot_id"))[0]?.bot_id;
    if (!bot) return reply(503);
    const user = await identity(initData, bot);
    if (!user) return reply(401);
    const account = (
      await db(
        acl +
          "?select=status,is_editor,display_name,member_id,duty_role,notify,notify_room&telegram_id=eq." +
          user.id,
      )
    )[0];
    const admin = account?.is_editor === true && account.status === "approved";
    if (action === "request" && !account)
      await db(acl, "POST", { telegram_id: user.id, display_name: user.name });
    if (action === "presence") {
      if (!admin) return reply(403);
      await db(acl+"?telegram_id=eq."+user.id,"PATCH",{last_seen:new Date().toISOString()});
      return reply(200, await db(acl+"?select=display_name&status=eq.approved&is_editor=eq.true&last_seen=gte."+encodeURIComponent(new Date(Date.now()-90000).toISOString())));
    }
    if (["bind", "respond", "notify", "history"].includes(action))
      return await actions({
        action,
        input,
        account,
        user,
        admin,
        db,
        room,
        acl,
        reply,
        base,
      });
    if (action === "status" || action === "request" || action === "read") {
      const status = admin
        ? "owner"
        : account?.status || (action === "request" ? "pending" : "new");
      if (action !== "read")
        return reply(200, {
          status,
          memberId: account?.member_id,
          role: admin ? "owner" : account?.duty_role || "cadet",
          notify: account?.notify && account.notify_room === decodeURIComponent(room),
        });
      if (!admin && status !== "approved") return reply(403);
      const [row] = await db(
        "duty_sync?room_code=eq." + room + "&select=state_json,updated_at",
      );
      if (!row) return reply(404);
      if (!admin) row.state_json = participantView(row.state_json, account);
      return reply(200, [row]);
    }
    if (!admin) return reply(403);
    if (action === "decide") {
      if (
        typeof target !== "string" ||
        !/^\d{1,16}$/.test(target) ||
        !["approved", "denied"].includes(decision)
      )
        return reply(400);
      const changed = await db(
        acl + "?is_editor=eq.false&telegram_id=eq." + target,
        "PATCH",
        {
          status: decision,
          ...(decision === "denied"
            ? { notify: false, member_id: null, duty_role: "cadet" }
            : {}),
          decided_at: new Date().toISOString(),
        },
      );
      if (!changed.length) return reply(404);
    }
    if (action === "list" || action === "decide")
      return reply(
        200,
        await db(acl + "?is_editor=eq.false&order=requested_at.desc"),
      );
    if (
      action !== "save" ||
      typeof base !== "string" ||
      !Number.isFinite(Date.parse(base)) ||
      !state?.schedules ||
      typeof state.schedules !== "object" ||
      Array.isArray(state.schedules) ||
      !["members", "taskTemplates", "logs", "backups"].every((k) =>
        Array.isArray(state[k]),
      )
    )
      return reply(400);
    const rows = await db(
      "duty_sync?room_code=eq." +
        room +
        "&updated_at=eq." +
        encodeURIComponent(base) +
        "&select=updated_at",
      "PATCH",
      {
        editor_label: account.display_name || "Редактор", state_json: state,
        updated_at: new Date(
          Math.max(Date.now(), Date.parse(base) + 1),
        ).toISOString(),
      },
    );
    return rows.length === 1 ? reply(200, rows[0]) : reply(409);
  } catch (error) {
    if (error instanceof ProfileConflict) return reply(409);
    return reply(500);
  }
});
