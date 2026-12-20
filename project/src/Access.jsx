import { Offline } from "./Offline";
import { SignIn } from "./Android";
import { Atmosphere, Mark } from "./MotionKit";
import React, { useEffect, useState } from "react";
import { LockKeyhole, Shield, RefreshCw } from "lucide-react";
import { SUPA_URL, SUPA_KEY, tg } from "./connection";
export async function access(action, details = {}) {
  const response = await fetch(
    SUPA_URL +
      (window.DutyNative
        ? "/functions/v1/duty-mobile"
        : "/functions/v1/duty-access"),
    {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPA_KEY },
      body: JSON.stringify({
        action,
        ...details,
        initData: tg?.initData,
        session: window.DutyNative?.token(),
      }),
      signal: AbortSignal.timeout?.(15000),
    },
  );
  if (
    window.DutyNative &&
    (response.status === 401 || response.status === 403)
  ) {
    window.DutyNative.clear();
    location.reload();
  }
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}
export function Gate({ children }) {
  const checking = React.useRef(false),
    initial = React.useRef(null);
  const admitted = (state) => ["owner", "approved"].includes(state);
  const [state, set] = useState(
      tg?.initData || window.DutyNative?.token() ? "checking" : "browser",
    ),
    [busy, wait] = useState(false);
  async function check(action = "status") {
    if ((!window.DutyNative?.token() && !tg?.initData) || checking.current)
      return;
    checking.current = true;
    wait(true);
    try {
      initial.current = await access(action);
      set(initial.current.status);
    } catch (e) {
      set((old) =>
        e.message === "401"
          ? "expired"
          : e.message === "403"
            ? "denied"
            : ["owner", "approved"].includes(old)
              ? old
              : "error",
      );
    } finally {
      checking.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    if (admitted(state) || (!window.DutyNative?.token() && !tg?.initData))
      return;
    check();
    const interval = setInterval(() => check(), 30000);
    const recheck = () => {
      if (!document.hidden) check();
    };
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("online", recheck);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("online", recheck);
    };
  }, [admitted(state)]);
  if (window.DutyNative && !window.DutyNative.token()) return <SignIn />;
  if (admitted(state))
    return React.cloneElement(children, { initialAccess: initial.current });
  const [title, desc] = {
    browser: [
      "Вход через Telegram",
      "Открой бота и нажми кнопку запуска приложения.",
    ],
    checking: ["Проверяем доступ", "Подожди несколько секунд."],
    new: [
      "Доступ по заявке",
      "Администраторы увидят твоё имя и Telegram ID. После одобрения здесь появится график.",
    ],
    pending: [
      "Заявка на рассмотрении",
      "После одобрения график откроется автоматически.",
    ],
    denied: [
      "Доступ закрыт",
      "Свяжись с администратором, чтобы уточнить решение.",
    ],
    expired: [
      "Открой приложение заново",
      "Запусти его из Telegram, чтобы подтвердить вход.",
    ],
  }[state] || [
    "Не удалось проверить доступ",
    "Проверь подключение и повтори попытку.",
  ];
  return (
    <main className="accessGate light">
      <Atmosphere />
      <section role="status">
        <div className="gateIcon">
          {state === "pending" ? <Shield /> : <Mark />}
        </div>
        <b>Duty · {DUTY_CLIENT.version ?? "4.1.0"}</b>
        <h1>{title}</h1>
        <p>{desc}</p>
        {["error", "browser", "expired"].includes(state) && <Offline />}
        {state === "browser" || state === "expired" ? (
          <a href={DUTY_CLIENT.bot ?? "https://example.invalid"}>
            Открыть Telegram
          </a>
        ) : (
          <button
            disabled={busy}
            onClick={() => check(state === "new" ? "request" : "status")}
          >
            {busy
              ? "Проверяем…"
              : state === "new"
                ? "Отправить заявку"
                : "Обновить"}
          </button>
        )}
      </section>
    </main>
  );
}
export function Binding({ model: m, user: r, refresh = null }) {
  return (
    <form
      className="suite compact"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          await access("bind", {
            input: {
              target: String(r.telegram_id),
              memberId: f.get("member"),
              role: f.get("role"),
            },
          });
          if (refresh) await refresh();
          await m.pullFromCloudNow();
          m.showToast("Привязка сохранена");
        } catch (error) {
          m.showToast(error.message === "409"
            ? "Курсант уже привязан к другому пользователю"
            : "Проверьте доступ и привязку курсанта");
        }
      }}
    >
      <select
        name="member"
        aria-label="Привязка к профилю"
        defaultValue={r.member_id || ""}
      >
        <option value="">Без привязки</option>
        {m.members.map((p) => (
          <option key={p.id} value={p.id}>
            {p.fullName}
          </option>
        ))}
      </select>
      {!r.is_editor && (
        <select
          aria-label="Полномочия"
          name="role"
          defaultValue={r.duty_role || "cadet"}
        >
          <option value="cadet">Курсант</option>
          <option value="leader">Командир отделения</option>
          <option value="deputy">Заместитель</option>
        </select>
      )}
      {r.is_editor && <input type="hidden" name="role" value="cadet" />}
      <button>Сохранить привязку</button>
    </form>
  );
}
export function Requests({ model }) {
  const [list, show] = useState([]),
    [error, fail] = useState(false),
    [busy, wait] = useState(false);
  async function load(target = "", decision = "") {
    if (busy) return;
    wait(true);
    fail(false);
    try {
      show(await access(target ? "decide" : "list", { target, decision }));
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  return (
    <section className="panel approvals">
      <header>
        <strong>Доступ к графику</strong>
        <button
          aria-label="Обновить заявки"
          disabled={busy}
          onClick={() => load()}
        >
          <RefreshCw size={17} />
        </button>
      </header>
      {error ? (
        <p role="alert">Не удалось обновить список. Повтори попытку.</p>
      ) : (
        !list.length && <p>{busy ? "Загрузка…" : "Новых заявок нет"}</p>
      )}
      {list.map((r) => (
        <article key={r.telegram_id}>
          <strong>{r.display_name}</strong>
          <p>
            ID {r.telegram_id} ·{" "}
            {r.status === "approved"
              ? "Есть доступ"
              : r.status === "pending"
                ? "Новая заявка"
                : "Доступ закрыт"}
          </p>
          {model.teamEnabled && r.status === "approved" && (
            <Binding
              key={JSON.stringify([r.member_id, r.duty_role])}
              model={model}
              user={r}
              refresh={() => load()}
            />
          )}
          {r.status !== "approved" && (
            <button
              disabled={busy}
              onClick={() => load(r.telegram_id, "approved")}
            >
              Одобрить
            </button>
          )}
          {r.status !== "denied" && (
            <button
              disabled={busy}
              onClick={() => {
                if (
                  r.status !== "approved" ||
                  confirm("Отозвать доступ у " + r.display_name + "?")
                )
                  load(r.telegram_id, "denied");
              }}
            >
              {r.status === "approved" ? "Отозвать доступ" : "Отклонить"}
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
