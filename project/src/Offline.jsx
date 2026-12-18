import React, { useState } from "react";
import { addDaysISO, formatRuDate } from "./dates";

const key = (DEMO ? "demo." : "") + "duty.offline.v3";
const encode = new TextEncoder();
async function derive(password, salt) {
  const base = await crypto.subtle.importKey(
    "raw",
    encode.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
// Only the selected person's next seven days. No roster, files or Telegram identifiers.
export function brief(m) {
  const id = m.actor.memberId;
  return {
    time: Date.now(),
    days: Array.from({ length: 7 }, (_, i) => {
      const d = addDaysISO(m.todayISO, i),
        day = m.schedules[d];
      const lines = (day?.planner || []).flatMap((item) => {
        if (item.kind === "lesson" && !item.cancelled)
          return [
            item.start +
              "–" +
              item.end +
              " · " +
              item.title +
              " · " +
              item.place +
              (item.homework ? " · " + item.homework : ""),
          ];
        if (item.kind === "task" && !item.done && item.memberId === id)
          return ["Поручение · " + item.title];
        if (item.kind === "note") return [item.title];
        return [];
      });
      return {
        date: d,
        lines: [...m.jobs(day, id), day?.note, ...lines].filter(Boolean),
      };
    }),
  };
}
export function Offline({ model = null }) {
  const [view, set] = useState(null),
    [notice, say] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e) {
    const reading = e.nativeEvent["submitter"]?.value === "read";
    e.preventDefault();
    const form = e.currentTarget,
      pass = String(new FormData(form).get("pass"));
    wait(true);
    try {
      if (model && !reading) {
        const salt = crypto.getRandomValues(new Uint8Array(16)),
          iv = crypto.getRandomValues(new Uint8Array(12));
        const data = await crypto.subtle.encrypt(
          { name: "AES-GCM", iv },
          await derive(pass, salt),
          encode.encode(JSON.stringify(brief(model))),
        );
        localStorage.setItem(
          key,
          JSON.stringify({
            salt: [...salt],
            iv: [...iv],
            text: btoa(
              Array.from(new Uint8Array(data), (v) =>
                String.fromCharCode(v),
              ).join(""),
            ),
          }),
        );
        say("Сохранено на этом устройстве. После изменений обновите копию.");
      } else {
        const box = JSON.parse(localStorage.getItem(key));
        const raw = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: new Uint8Array(box.iv) },
          await derive(pass, new Uint8Array(box.salt)),
          Uint8Array.from(atob(box.text), (c) => c.charCodeAt(0)),
        );
        const saved = JSON.parse(new TextDecoder().decode(raw));
        if (Date.now() - saved.time > 7 * 86400000) {
          localStorage.removeItem(key);
          say("Обновите копию в приложении");
          return;
        }
        set(saved);
        say("");
      }
      form.reset();
    } catch {
      say(
        model && !reading
          ? "Не удалось записать копию. Проверьте память."
          : "Нет копии или неверный пароль.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="suite compact"
      onToggle={(e) => {
        if (!e.currentTarget.open) set(null);
      }}
    >
      <summary>
        {model ? "Сохранить неделю без сети" : "Открыть офлайн-копию"}
      </summary>
      <p>
        {model
          ? "Занятия, заметки и личные назначения на 7 дней. Задайте пароль. Сохранение заменит предыдущую копию на устройстве."
          : "Записи доступны только для чтения."}
      </p>
      <form onSubmit={submit}>
        <input
          required
          minLength={10}
          name="pass"
          type="password"
          autoComplete="off"
          placeholder="Пароль · от 10 символов"
        />
        {model && (
          <button value="read" disabled={busy}>
            Прочитать копию
          </button>
        )}
        <button disabled={busy}>
          {model ? "Зашифровать и сохранить" : "Открыть неделю"}
        </button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {view && (
        <>
          <small>Сохранено {new Date(view.time).toLocaleString("ru-RU")}</small>
          {view.days.map((d) => (
            <article key={d.date}>
              <strong>{formatRuDate(d.date)}</strong>
              {d.lines.map((s, i) => (
                <p key={i}>{s}</p>
              ))}
            </article>
          ))}
        </>
      )}
      <button
        onClick={() => {
          if (confirm("Удалить автономную копию?")) {
            localStorage.removeItem(key);
            set(null);
            say("Копия удалена");
          }
        }}
      >
        Удалить копию
      </button>
    </details>
  );
}
