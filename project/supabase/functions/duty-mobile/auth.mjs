const production =
  "e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d";
export async function identity(raw, bot, publicHex = production) {
  try {
    if (
      typeof raw !== "string" ||
      raw.length > 16384 ||
      !/^\d{1,16}$/.test(bot)
    )
      return null;
    const params = new URLSearchParams(raw),
      signature = params.get("signature"),
      age = Date.now() / 1000 - Number(params.get("auth_date"));
    if (
      !signature ||
      !Number.isFinite(age) ||
      age > 3600 ||
      age < -30 ||
      new Set(params.keys()).size !== params.size
    )
      return null;
    params.delete("hash");
    params.delete("signature");
    params.sort();
    const data =
      bot +
      ":WebAppData\n" +
      [...params].map(([k, v]) => k + "=" + v).join("\n");
    const key = await crypto.subtle.importKey(
      "raw",
      Uint8Array.from(publicHex.match(/../g), (v) => parseInt(v, 16)),
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    const sig = Uint8Array.from(
      atob(signature.replace(/-/g, "+").replace(/_/g, "/")),
      (c) => c.charCodeAt(0),
    );
    if (
      !(await crypto.subtle.verify(
        "Ed25519",
        key,
        sig,
        new TextEncoder().encode(data),
      ))
    )
      return null;
    const u = JSON.parse(params.get("user"));
    if (!Number.isSafeInteger(u.id) || u.id <= 0) return null;
    return {
      id: String(u.id),
      name: [u.first_name, u.last_name, u.username && "@" + u.username]
        .filter(Boolean)
        .join(" ")
        .slice(0, 120),
    };
  } catch {
    return null;
  }
}
