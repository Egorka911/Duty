import React, { useState } from "react";
import { addDaysISO, formatRuDate } from "./dates";
import {
  canReview,
  stages,
  attachment,
} from "../supabase/functions/_shared/team.mjs";
export const monday = (d) =>
  addDaysISO(d, -((new Date(d + "T12:00").getDay() + 6) % 7));
export const week = (d) =>
  Array.from({ length: 7 }, (_, i) => addDaysISO(monday(d), i));
export function lessons(day) {
  return (day?.planner || [])
    .filter((i) => i.kind === "lesson")
    .sort((a, b) => a.start.localeCompare(b.start));
}
export async function upload(f) {
  if (!f?.size) return;
  if (f.type.startsWith("image/") && f.size <= 15 * 1024 * 1024) {
    const bitmap = await createImageBitmap(f);
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, 1100 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas
      .getContext("2d")
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    for (const quality of [0.84, 0.65, 0.45, 0.28]) {
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= 350000)
        return attachment({ name: f.name.slice(0, 120) + ".jpg", data });
    }
  }
  if (f.size > 256 * 1024) throw Error("Файл больше 256 КБ после сжатия");
  const data = await new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => no(Error("Не удалось прочитать файл"));
    r.readAsDataURL(f);
  });
  return attachment({ name: f.name, data });
}
export function FileLink({ file }) {
  if (!file) return null;
  return (
    <a
      download={file.name}
      href={file.data}
      onClick={(e) => {
        if (window.DutyNative?.download) {
          e.preventDefault();
          window.DutyNative.download(file.name, file.data);
        }
      }}
    >
      ↓ {file.name}
    </a>
  );
}
export function LessonFields({ lesson }) {
  return (
    <details className="suite compact">
      <summary>Задание, цвет, вложение и повтор</summary>
      <label>
        Домашнее задание
        <textarea
          name="homework"
          maxLength={700}
          defaultValue={lesson?.homework}
        />
      </label>
      <label>
        Конспект
        <textarea name="notes" maxLength={4000} defaultValue={lesson?.notes} />
      </label>
      <label>
        Цвет предмета
        <input
          type="color"
          name="color"
          defaultValue={lesson?.color || "#008e92"}
        />
      </label>
      <label>
        PDF или фото до 256 КБ
        <input
          type="file"
          name="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
        />
      </label>
      {lesson?.file && (
        <label>
          <input type="checkbox" name="remove" /> Удалить вложение
        </label>
      )}
      {lesson ? (
        <label>
          <input
            type="checkbox"
            name="cancel"
            defaultChecked={lesson.cancelled}
          />{" "}
          Занятие отменено
        </label>
      ) : (
        <label>
          Сколько недель подряд
          <input
            type="number"
            min="1"
            max="53"
            defaultValue={1}
            name="repeat"
          />
        </label>
      )}
    </details>
  );
}
export function TaskFlow({ model: m, item, date }) {
  const [error, set] = useState(""),
    [busy, wait] = useState(false);
  if (!m.teamEnabled) return null;
  const stage = item.done ? "done" : item.stage || "assigned";
  const person = (id) => m.members.find((p) => String(p.id) === id);
  const mine = item.memberId === m.actor.memberId;
  const review = canReview(
    m.actor.role,
    person(m.actor.memberId),
    person(item.memberId),
  );
  const allowed = mine || review;
  return (
    <details className="suite compact">
      <summary>
        {stages[stage]} · {item.thread?.length || 0} записей
      </summary>
      {item.thread?.map((t, i) => (
        <div key={i}>
          <strong>{person(t.who)?.fullName || "Администратор"}</strong> ·{" "}
          {stages[t.stage]}
          <small>{new Date(t.now).toLocaleString("ru-RU")}</small>
          <p>{t.comment}</p>
          {t.file?.data?.startsWith("data:image/") && (
            <img
              className="proof"
              loading="lazy"
              src={t.file.data}
              alt="Фотоотчёт"
            />
          )}
          <FileLink file={t.file} />
        </div>
      ))}
      {allowed && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              fields = new FormData(form),
              next = e.nativeEvent["submitter"]?.value,
              rev = m.revision.current;
            wait(true);
            set("");
            try {
              const file = await upload(fields.get("proof"));
              if (m.revision.current !== rev)
                throw Error("Данные обновились. Проверьте поручение.");
              if (
                await m.act({
                  kind: "task",
                  date,
                  id: item.id,
                  comment: String(fields.get("comment")).trim(),
                  file,
                  stage: next,
                })
              )
                form.reset();
            } catch (e) {
              set(e.message);
            } finally {
              wait(false);
            }
          }}
        >
          <textarea
            name="comment"
            placeholder="Комментарий"
            aria-label="Комментарий"
            maxLength={800}
          />
          <label>
            Фотоотчёт или PDF до 256 КБ после сжатия
            <input
              name="proof"
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <fieldset disabled={busy}>
            <button>Отправить</button>
            {mine && stage === "assigned" && (
              <button value="active">Принять</button>
            )}
            {mine && stage === "active" && (
              <button value="review">На проверку</button>
            )}
            {review && stage === "review" && (
              <>
                <button value="done">Одобрить</button>
                <button value="active">На доработку</button>
              </>
            )}
          </fieldset>
        </form>
      )}
    </details>
  );
}
export function StudyWeek({ model: m }) {
  const days = week(m.planDate);
  function copy() {
    let next = { ...m.schedules },
      n = 0;
    for (const d of days) {
      const day = next[d] || { date: d, slots: [], batteryDutyIds: [] };
      const incoming = lessons(next[addDaysISO(d, -7)]).filter(
        (l) =>
          !l.cancelled &&
          !lessons(day).some((t) => t.start === l.start && t.title === l.title),
      );
      n += incoming.length;
      if (incoming.length)
        next[d] = {
          ...day,
          planner: [
            ...(day.planner || []),
            ...incoming.map((i) => ({ ...i, id: crypto.randomUUID() })),
          ],
        };
    }
    if (JSON.stringify(next).length > 3000000)
      return m.showToast("Недостаточно места для вложений");
    if (!n) return m.showToast("Нет новых занятий для копирования");
    if (confirm("Добавить занятий из предыдущей недели — " + n + "?"))
      m.commit("Занятия скопированы", { schedules: next }, true);
  }
  return (
    <details className="suite glass">
      <summary>Учебная неделя · {formatRuDate(days[0])}</summary>
      <div className="line">
        <button onClick={() => m.setPlanDate(addDaysISO(m.planDate, -7))}>
          ← Неделя
        </button>
        <button onClick={() => m.setPlanDate(addDaysISO(m.planDate, 7))}>
          Неделя →
        </button>
      </div>
      {days.map((d) => (
        <button
          className="schoolDay"
          key={d}
          aria-pressed={d === m.planDate}
          onClick={(e) => {
            m.setPlanDate(d);
            e.currentTarget.closest("details").open = false;
          }}
        >
          {formatRuDate(d)}{" "}
          {lessons(m.schedules[d]).map((l) => (
            <span
              style={{
                borderLeftColor: l.color,
                textDecoration: l.cancelled ? "line-through" : "none",
              }}
              key={l.id}
            >
              {l.start} · {l.title} {l.place} {l.homework && " · ДЗ"}
            </span>
          ))}
        </button>
      ))}
      {m.isUserAdmin && (
        <button onClick={copy}>Скопировать занятия с прошлой недели</button>
      )}
    </details>
  );
}
