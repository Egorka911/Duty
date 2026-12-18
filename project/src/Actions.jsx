import React from "react";
export default function Actions(props) {
  const {
    enable,
    formatRuDate,
    guide,
    help,
    install,
    labelFor,
    localStorage,
    members,
    mode,
    notify,
    offer,
    offset,
    pick,
    reminder,
    rows,
    shift,
    start,
    toggle,
    upcoming,
    value,
    who,
  } = props;
  return (
    <>
      {" "}
      {mode === "Неделя" && (
        <div className="week">
          <button
            aria-label="Предыдущая неделя"
            onClick={() => shift(offset - 1)}
          >
            ‹
          </button>
          <button onClick={() => shift(0)}>
            {formatRuDate(start)} — {formatRuDate(rows[6])}
            <small>К текущей неделе</small>
          </button>
          <button
            aria-label="Следующая неделя"
            onClick={() => shift(offset + 1)}
          >
            ›
          </button>
        </div>
      )}
      {mode === "Мои дежурства" && (
        <section className="panel">
          <label>
            Моя фамилия
            <select
              disabled={!!props.profile?.memberId}
              value={who}
              onChange={(e) => {
                pick(e.target.value);
                localStorage.dutyPerson = e.target.value;
                toggle(false);
                localStorage.dutyAlert = "no";
              }}
            >
              <option value="">Выберите себя</option>
              {[...members]
                .sort((a, b) => a.fullName.localeCompare(b.fullName, "ru"))
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} · {m.squad} отд.
                  </option>
                ))}
            </select>
          </label>
          {who && (
            <>
              <strong>
                {upcoming.length
                  ? "Ближайшее дежурство · " +
                    labelFor(upcoming[0]).toLowerCase()
                  : "Предстоящих дежурств нет"}
              </strong>
              <button className="pill" onClick={enable}>
                {window.DutyNative
                  ? "Ближайшая смена в календарь"
                  : notify
                    ? "Отключить уведомления"
                    : "Напоминать накануне"}
              </button>
              {!window.DutyNative && (
                <small>
                  Уведомление появится при открытом сайте за день до дежурства.
                  Выбор сохраняется на этом устройстве.
                </small>
              )}
              {reminder && (
                <small>
                  Для напоминания при закрытом сайте добавьте событие в
                  календарь телефона. При изменении расписания обновите его
                  вручную.
                </small>
              )}
            </>
          )}
        </section>
      )}
      <div className="install">
        {!DEMO &&
          !window.DutyNative &&
          !window.Telegram?.WebApp?.initData &&
          !window.matchMedia("(display-mode: standalone)").matches && (
            <button
              className="pill"
              onClick={async () => {
                if (install) {
                  await install.prompt();
                  offer(null);
                  window.installEvent = null;
                } else guide(!help);
              }}
            >
              Установить на телефон
            </button>
          )}
        {help && (
          <small>
            В Chrome откройте меню ⋮ → «Добавить на главный экран». На iPhone
            используйте Safari → «Поделиться» → «На экран Домой».
          </small>
        )}
      </div>
    </>
  );
}
