import { events } from "./events.mjs";
// Invoked only by a private scheduler, never by a client's browser.
async function matches(a: string, b: string | null) {
  if (!b) return false;
  const digest = async (s: string) =>
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    );
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
Deno.serve(async (req) => {
  const secret = Deno.env.get("DUTY_CRON_SECRET"),
    token = Deno.env.get("DUTY_BOT_TOKEN");
  if (
    !secret ||
    !token ||
    req.method !== "POST" ||
    !(await matches(secret, req.headers.get("x-duty-secret")))
  )
    return new Response(null, { status: 403 });
  const room = encodeURIComponent(Deno.env.get("DUTY_ROOM") || "demo_room");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  async function db(path: string, method = "GET", row?: unknown) {
    const r = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/" + path, {
      method,
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        Prefer: "resolution=ignore-duplicates,return=representation",
      },
      body: row ? JSON.stringify(row) : undefined,
    });
    if (!r.ok) throw Error("Storage unavailable");
    return r.json();
  }
  try {
    const users = await db(
      "duty_access_v21?select=telegram_id,member_id,last_history_id&notify_room=eq." + room + "&notify=eq.true&status=eq.approved&member_id=not.is.null",
    );
    if (!users.length) return Response.json({ sent: 0 });
    const now = new Date(),
      history = "duty_history?room_code=eq." + room;
    const [current] = await db(
      history + "&select=id,snapshot,created_at&order=id.desc&limit=1",
    );
    if (!current) return Response.json({ sent: 0 });
    const snapshots = new Map();
    async function prior(cursor) {
      if (cursor === current.id) return null;
      const filter = cursor
        ? "&id=lte." + cursor + "&order=id.desc&limit=1"
        : "&id=lt." + current.id + "&order=id.desc&limit=1";
      if (!snapshots.has(filter))
        snapshots.set(
          filter,
          db(history + "&select=snapshot" + filter).then(
            (rows) => rows[0]?.snapshot,
          ),
        );
      return snapshots.get(filter);
    }
    let sent = 0,
      failed = 0;
    const queue = [...users];
    async function deliver(u: any) {
      const chat = String(u.telegram_id),
        id = String(u.member_id);
      if (!current.snapshot.members.some((p: any) => String(p.id) === id))
        return;
      const account =
        "duty_access_v21?telegram_id=eq." +
        encodeURIComponent(chat) +
        "&member_id=eq." +
        encodeURIComponent(id) +
        "&notify=eq.true&notify_room=eq." + room;
      const previous = await prior(u.last_history_id);
      const messages = events(now, current.snapshot, id, previous);
      if (u.last_history_id && u.last_history_id !== current.id && !previous)
        messages.push(["schedule", "История обновилась. Проверьте расписание и поручения в Duty."]);
      let retry = false;
      for (const [kind, text] of messages) {
        const event_key =
          room + "/" + (kind === "schedule" ? "schedule/" + current.id : kind);
        const claim = await db("duty_delivery", "POST", {
          telegram_id: chat,
          event_key,
        });
        if (!claim.length) continue;
        try {
          const r = await fetch(
            "https://api.telegram.org/bot" + token + "/sendMessage",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ chat_id: chat, text }),
              signal: AbortSignal.timeout(6000),
            },
          );
          const response = await r.json().catch(() => null);
          if (r.status === 403 ||
              (r.status === 400 && /chat not found/i.test(response?.description || ""))) {
            await db(account, "PATCH", { notify: false });
            failed++;
            return;
          }
          if (!r.ok || !response?.ok) throw Error();
          sent++;
        } catch {
          failed++;
          retry = true;
          await db(
            "duty_delivery?telegram_id=eq." +
              encodeURIComponent(chat) +
              "&event_key=eq." +
              encodeURIComponent(event_key),
            "DELETE",
          );
        }
      }
      if (!retry && current.id !== u.last_history_id)
        await db(
          account +
            (u.last_history_id
              ? "&last_history_id=eq." + u.last_history_id
              : "&last_history_id=is.null"),
          "PATCH",
          { last_history_id: current.id },
        );
    }
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        while (queue.length) await deliver(queue.shift());
      }),
    );
    return Response.json({ sent, failed });
  } catch {
    return new Response(null, { status: 503 });
  }
});
