import React, { useState } from "react";
import { UserRound, ChevronRight } from "lucide-react";
import { roles } from "../supabase/functions/_shared/team.mjs";
import { briefing, shifts } from "../supabase/functions/_shared/day.mjs";
import { special } from "./distribution";
import { formatRuDate, addDaysISO } from "./dates";
import { board } from "./planData";
async function portrait(file) {
  if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024)
    throw Error();
  const img = await createImageBitmap(file),
    side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  canvas
    .getContext("2d")
    .drawImage(
      img,
      (img.width - side) / 2,
      (img.height - side) / 2,
      side,
      side,
      0,
      0,
      192,
      192,
    );
  img.close();
  return canvas.toDataURL("image/jpeg", 0.76);
}
function records(m, id, dates) {
  return dates.flatMap((d) =>
    shifts(m.schedules[d], id, m.hub.rules)
      .filter((j) => !j.isPenalty)
      .map((j) => ({ date: d, title: j.title, type: special(d, m.hub.rules) })),
  );
}
export function Journal({ m }) {
  const [range, choose] = useState(30);
  const dates = Object.keys(m.schedules).filter(
    (d) => d <= m.todayISO && d >= addDaysISO(m.todayISO, 1 - range),
  );
  return (
    <details className="suite glass">
      <summary>Журнал нагрузки</summary>
      <div>
        {[7, 30, 90, 365].map((n) => (
          <button key={n} aria-pressed={range === n} onClick={() => choose(n)}>
            {n} дн.
          </button>
        ))}
      </div>
      <small>
        По сегодня включительно, без штрафных. Праздничные выходные учтены в
        праздниках.
      </small>
      <table className="journal">
        <thead>
          <tr>
            <th>Курсант</th>
            <th>Всего</th>
            <th>Вых.</th>
            <th>Празд.</th>
          </tr>
        </thead>
        <tbody>
          {m.members.map((p) => {
            const list = records(m, String(p.id), dates);
            return (
              <tr key={p.id}>
                <td>{p.fullName}</td>
                <td>{list.length}</td>
                <td>{list.filter((x) => x.type === "weekend").length}</td>
                <td>{list.filter((x) => x.type === "holiday").length}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </details>
  );
}
export function Cabinet({ m, me }) {
  const id = m.actor.memberId,
    photo = m.hub.portraits?.[id];
  const dates = Object.keys(m.schedules)
    .filter((d) => d < m.todayISO)
    .sort()
    .reverse();
  const history = records(m, id, dates);
  const tasks = board(m.schedules, id, "");
  const [busy, wait] = useState(false);
  const rev = m.revision.current;
  return (
    <details className="cabinet suite">
      <summary aria-label="Личный кабинет">
        {photo ? (
          <img alt="" src={photo} />
        ) : (
          <span className="portrait">
            {me ? me.fullName[0] : <UserRound />}
          </span>
        )}
        <span>
          <b>{me?.fullName || "Личный кабинет"}</b>
          <small>
            {me ? me.squad + " отд. · " : ""}
            {roles[m.actor.role]}
          </small>
        </span>
        <ChevronRight />
      </summary>
      {me ? (
        <div>
          {m.teamEnabled && (
            <>
              <label>
                Фотография профиля
                <input
                  type="file"
                  accept="image/jpeg,image/webp,image/png"
                  disabled={busy}
                  onChange={async (e) => {
                    const f = e.target.files[0];
                    if (!f) return;
                    e.target.value = "";
                    wait(true);
                    try {
                      const photo = await portrait(f);
                      if (rev !== m.revision.current)
                        return m.showToast(
                          "Данные обновились. Выберите фото ещё раз.",
                        );
                      await m.act({ kind: "portrait", photo });
                    } catch {
                      m.showToast("Выберите изображение до 15 МБ");
                    } finally {
                      wait(false);
                    }
                  }}
                />
              </label>
              {photo && (
                <button
                  onClick={() => m.act({ kind: "portrait", photo: null })}
                >
                  Удалить фото
                </button>
              )}
            </>
          )}
          <p>
            Поручения ·{" "}
            {tasks.filter((x) => x.item.kind === "task" && x.item.done).length}{" "}
            из {tasks.length} выполнено
          </p>
          <details>
            <summary>История дежурств · {history.length}</summary>
            {history.map((r, i) => (
              <p key={i}>
                {formatRuDate(r.date)} · {r.title}
                {r.type === "holiday"
                  ? " · праздник"
                  : r.type === "weekend"
                    ? " · выходной"
                    : ""}
              </p>
            ))}
          </details>
          <pre>{briefing(m, m.tomorrowISO, id)}</pre>
        </div>
      ) : (
        <p>
          {m.teamEnabled
            ? "Попросите администратора привязать профиль в «Архиве»."
            : "Выберите себя в разделе «Мои дежурства»."}
        </p>
      )}
    </details>
  );
}
