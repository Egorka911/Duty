import { events } from "./events.mjs";
// Invoked only by a private scheduler, never by a client's browser.
Deno.serve(async (req) => {
  const secret = Deno.env.get("DUTY_CRON_SECRET"),
    token = Deno.env.get("DUTY_BOT_TOKEN");
  if (
    !secret ||
    !token ||
    req.method !== "POST" ||
    req.headers.get("x-duty-secret") !== secret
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
      "duty_access_v21?select=telegram_id,member_id&notify=eq.true&status=eq.approved&member_id=not.is.null",
    );
    if (!users.length) return Response.json({ sent: 0 });
    const now = new Date(),
      cutoff = encodeURIComponent(new Date(+now - 15 * 60000).toISOString());
    const [current] = await db(
      "duty_history?room_code=eq." +
        room +
        "&select=id,snapshot,created_at&order=id.desc&limit=1",
    );
    if (!current) return Response.json({ sent: 0 });
    const recent = Date.parse(current.created_at) >= +now - 15 * 60000;
    const [previous] = recent
      ? await db(
          "duty_history?room_code=eq." +
            room +
            "&select=snapshot&created_at=lt." +
            cutoff +
            "&order=id.desc&limit=1",
        )
      : [];
    let sent = 0,
      failed = 0;
    for (const u of users) {
      const chat = String(u.telegram_id),
        id = String(u.member_id);
      if (!current.snapshot.members.some((p: any) => String(p.id) === id))
        continue;
      const messages = events(
        now,
        current.snapshot,
        id,
        recent ? previous?.snapshot : null,
      );
      for (const [kind, text, signature] of messages) {
        const event_key =
          kind === "schedule"
            ? kind +
              "/" +
              Array.from(
                new Uint8Array(
                  await crypto.subtle.digest(
                    "SHA-256",
                    new TextEncoder().encode(signature),
                  ),
                ),
              ).join(".")
            : kind;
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
          if (!r.ok || !(await r.json()).ok) throw Error();
          sent++;
        } catch {
          failed++;
          await db(
            "duty_delivery?telegram_id=eq." +
              encodeURIComponent(chat) +
              "&event_key=eq." +
              encodeURIComponent(event_key),
            "DELETE",
          );
        }
      }
    }
    return Response.json({ sent, failed });
  } catch {
    return new Response(null, { status: 503 });
  }
});
