import { respond, dateKey } from "./team.mjs";
export async function actions({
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
}: any) {
  if (account?.status !== "approved") return reply(403);
  if (!input || typeof input !== "object") return reply(400);
  if (action === "bind") {
    if (!admin) return reply(403);
    if (
      !/^\d{1,16}$/.test(input.target) ||
      !["cadet", "leader", "deputy"].includes(input.role)
    )
      return reply(400);
    const [row] = await db(
      "duty_sync?room_code=eq." + room + "&select=state_json",
    );
    if (
      input.memberId &&
      !row.state_json.members.some((m: any) => String(m.id) === input.memberId)
    )
      return reply(400);
    const [existing] = await db(
      acl + "?select=member_id&telegram_id=eq." + input.target,
    );
    const changed = await db(
      acl + "?status=eq.approved&telegram_id=eq." + input.target,
      "PATCH",
      {
        member_id: input.memberId || null,
        ...(existing?.member_id === input.memberId ? {} : { notify: false }),
        duty_role: input.memberId ? input.role : "cadet",
      },
    );
    return reply(changed.length ? 200 : 404);
  }
  if (action === "notify") {
    if (input.enabled === true && !account.member_id) return reply(400);
    await db(acl + "?telegram_id=eq." + user.id, "PATCH", {
      notify: input.enabled === true,
      notify_room: input.enabled === true ? decodeURIComponent(room) : null,
    });
    return reply(200);
  }
  if (action === "history") {
    if (!admin) return reply(403);
    const single = input?.id && /^\d+$/.test(String(input.id));
    return reply(
      200,
      await db(
        "duty_history?room_code=eq." +
          room +
          (single
            ? "&id=eq." + input.id + "&select=snapshot"
            : "&select=id,created_at,daily,summary,author&order=id.desc&limit=1000"),
      ),
    );
  }
  if (action !== "respond") return reply(400);
  const path = "duty_sync?room_code=eq." + room;
  const [row] = await db(path + "&select=updated_at,state_json");
  if (!base || base !== row.updated_at) return reply(409);
  const st = row.state_json;
  let result;
  try {
    result = respond(
      st,
      {
        memberId: account.member_id,
        role: admin ? "owner" : account.duty_role || "cadet",
      },
      input,
      dateKey(new Date(), st.hub?.zone),
    );
  } catch {
    return reply(400);
  }
  if (input.file && JSON.stringify(result.schedules).length > 3000000)
    return reply(413);
  const time = new Date(
    Math.max(Date.now(), Date.parse(base) + 1),
  ).toISOString();
  const log = {
    id: crypto.randomUUID(),
    time,
    ts: Date.parse(time),
    author: account.member_id || "Администратор",
    action: result.summary,
    details: input.kind,
    type: "TEAM",
  };
  const changed = await db(
    path + "&updated_at=eq." + encodeURIComponent(base) + "&select=updated_at",
    "PATCH",
    {
      updated_at: time, editor_label: account.display_name || "Участник",
      state_json: {
        ...st,
        schedules: result.schedules,
        hub: result.hub,
        logs: [log, ...(st.logs || [])].slice(0, 100),
      },
    },
  );
  return reply(changed.length ? 200 : 409);
}
