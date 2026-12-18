import React, { useState } from "react";
import { Mark, Atmosphere } from "./MotionKit";
import { SUPA_URL, SUPA_KEY, tg } from "./connection";
const bridge = window.DutyNative;
async function mobile(action, extra = {}) {
  const r = await fetch(SUPA_URL + "/functions/v1/duty-mobile", {
    method: "POST",
    headers: { apikey: SUPA_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      action,
      ...extra,
      ...(bridge ? { session: bridge.token() } : { initData: tg?.initData }),
    }),
    signal: AbortSignal.timeout?.(15000),
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
function Updates() {
  if (!window.DutyUpdates) return null;
  return (
    <button
      type="button"
      className="toBot"
      onClick={() => window.DutyUpdates.check()}
    >
      Проверить обновления · {DUTY_CLIENT.version}
    </button>
  );
}
export function SignIn() {
  const [code, set] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  async function login(e) {
    e.preventDefault();
    wait(true);
    fail("");
    try {
      const result = await mobile("exchange", {
        code: code.trim().replace(/\s/g, "").toLowerCase(),
      });
      if (!bridge.save(result.session, String(result.id)))
        throw Error("storage");
      location.reload();
    } catch (err) {
      fail(
        err.message === "401"
          ? "Код неверный или истёк. Получи новый в Telegram."
          : err.message === "403"
            ? "Нет доступа к графику. Обратись к администратору."
            : "Не удалось подключиться. Проверь интернет и повтори вход.",
      );
      wait(false);
    }
  }
  return (
    <main className="accessGate">
      <Atmosphere />
      <section>
        <div className="gateIcon">
          <Mark />
        </div>
        <b>{window.DutyUpdates ? "Duty Team" : "Duty · Android"}</b>
        <h1>Подключить телефон</h1>
        <p>
          Открой график в Telegram. В разделе «Архив» нажми «Подключить Android»
          и скопируй одноразовый код.
        </p>
        {window.DutyUpdates && (
          <p>Вход отключит предыдущую Android-сессию этого аккаунта.</p>
        )}
        <form onSubmit={login}>
          <input
            placeholder="Код из Telegram"
            aria-label="Код из Telegram"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            value={code}
            onChange={(e) => set(e.target.value)}
          />
          {error && <p role="alert">{error}</p>}
          <button disabled={busy || code.trim().length < 20}>
            {busy ? "Подключение…" : "Войти"}
          </button>
        </form>
        <button className="toBot" onClick={() => bridge.openBot()}>
          Открыть Telegram
        </button>
        <Updates />
      </section>
    </main>
  );
}
export function Device() {
  const [code, set] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  async function action(a) {
    if (a === "revoke" && !confirm("Отключить Android и отменить код?")) return;
    if (a === "logout" && !confirm("Выйти из Duty на телефоне?")) return;
    wait(true);
    say("");
    try {
      const data = await mobile(a);
      if (a === "logout") {
        bridge.clear();
        location.reload();
        return;
      }
      set(data.code || "");
      if (!data.code) say("Телефон отключён");
    } catch {
      if (
        a === "logout" &&
        confirm(
          "Сервер не подтвердил выход. Удалить вход на устройстве? При необходимости отзовите сессию через Telegram.",
        )
      ) {
        bridge.clear();
        location.reload();
        return;
      }
      say("Не удалось выполнить действие. Повтори попытку.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="device">
      <strong>Duty для Android</strong>
      {bridge ? (
        <>
          <p>Вход подтверждён через Telegram.</p>
          <Updates />
          <button disabled={busy} onClick={() => action("logout")}>
            Выйти на телефоне
          </button>
        </>
      ) : (
        <>
          <p>
            Один телефон на аккаунт. Вход на 7 дней. Новый вход отключит
            предыдущий телефон.
          </p>
          {code && (
            <>
              <code>{code}</code>
              <p>Код действует 3 минуты. Не пересылай его другим.</p>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(code);
                    say("Код скопирован");
                  } catch {
                    say("Зажми код и выбери «Копировать»");
                  }
                }}
              >
                Скопировать код
              </button>
            </>
          )}
          <button disabled={busy} onClick={() => action("issue")}>
            {code ? "Новый код" : "Подключить Android"}
          </button>
          <button disabled={busy} onClick={() => action("revoke")}>
            Отключить Android
          </button>
        </>
      )}
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
