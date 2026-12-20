import { Library, ManualSchedule, Scan, Warnings } from "./Learning";
import { TaskFlow, StudyWeek, LessonFields, FileLink, upload } from "./Study";
import React, { useEffect, useRef, useState } from "react";
import {
  BookOpenCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Circle,
  ClipboardList,
  MapPin,
  NotebookPen,
  Pencil,
  Plus,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import type { Model } from "./Home";
import { board, entries, DatedEntry, Entry } from "./planData";
import { addDaysISO, formatRuDate } from "./dates";

const groups = [
  {
    kind: "lesson",
    name: "Занятия",
    icon: BookOpenCheck,
    empty: "Занятий нет",
  },
  {
    kind: "task",
    name: "Поручения",
    icon: ClipboardList,
    empty: "Поручений нет",
  },
  { kind: "note", name: "Заметки", icon: NotebookPen, empty: "Заметок нет" },
] as const;
type Draft = { kind: Entry["kind"]; previous?: DatedEntry };
type Props = { model: Model };
const byTime = (a: Entry, b: Entry) =>
  a.kind === "lesson" && b.kind === "lesson"
    ? a.start.localeCompare(b.start)
    : 0;
const dateRange = { min: "1000-01-01", max: "9999-12-31" };

export function PlanLink({ model: m, date }: Props & { date: string }) {
  const list = entries(m.schedules[date]);
  const first = list
    .filter((e) => e.kind === "lesson" && !e.cancelled)
    .sort(byTime)[0];
  const pending = list.filter((e) => e.kind === "task" && !e.done);
  const preview =
    pending[0] || list.find((e) => e.kind === "note" && e.id !== "primary");
  const notes = list.filter((e) => e.kind === "note").length;
  return (
    <button className="planLink" onClick={() => m.openPlanner(date)}>
      <BookOpenCheck aria-hidden="true" />
      <span>
        <b>План дня</b>
        {pending.length > 0 && (
          <small>
            <ClipboardList size={15} />
            {pending.length}
          </small>
        )}
        {notes > 0 && (
          <small>
            <NotebookPen size={15} />
            {notes}
          </small>
        )}
        <em>
          {first?.kind === "lesson"
            ? first.start + " · " + first.title
            : preview?.title || "Занятия, поручения и заметки"}
        </em>
      </span>
      <ChevronRight size={18} />
    </button>
  );
}

function People({ model: m }: Props) {
  return (
    <>
      {[...m.members]
        .sort((a, b) => a.fullName.localeCompare(b.fullName, "ru"))
        .map((p) => (
          <option key={p.id} value={String(p.id)}>
            {p.fullName} · {p.squad} отд.
          </option>
        ))}
    </>
  );
}

function Editor({
  model: m,
  draft,
  person,
  close,
}: Props & { draft: Draft; person: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const { kind, previous } = draft;
  const old = previous?.item;
  const lesson = old?.kind === "lesson" ? old : null;
  const task = old?.kind === "task" ? old : null;
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const [busy, wait] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const val = (name: string) => String(data.get(name) || "").trim();
    const date = val("date");
    const rev = m.revision.current;
    wait(true);
    try {
      const common = {
        id: old?.id || crypto.randomUUID(),
        title: val("title"),
      };
      const item: Entry =
        kind === "lesson"
          ? {
              ...common,
              kind,
              start: val("start"),
              end: val("end"),
              teacher: val("teacher"),
              place: val("place"),
              color: val("color"),
              homework: val("homework"),
              notes: val("notes"),
              cancelled: !!val("cancel"),
              file: val("remove")
                ? undefined
                : (await upload(data.get("file"))) || lesson?.file,
            }
          : kind === "task"
            ? {
                ...common,
                kind,
                memberId: val("memberId"),
                thread:
                  task?.memberId === val("memberId") ? task.thread : undefined,
                stage:
                  task?.memberId === val("memberId") ? task?.stage : "assigned",
                done:
                  (task?.memberId === val("memberId") && task.done) || false,
              }
            : { ...common, kind };
      if (rev !== m.revision.current)
        throw Error("Данные изменились. Проверьте форму.");
      m.saveEntry(previous, { date, item }, Number(val("repeat") || 1));
      m.setPlanDate(date);
      close();
    } catch (err) {
      setError(err.message);
    } finally {
      wait(false);
    }
  }
  const label = { lesson: "Занятие", task: "Поручение", note: "Заметка" }[kind];
  return (
    <dialog
      ref={dialog}
      className="planEditor"
      onCancel={close}
      aria-labelledby="editorTitle"
    >
      <form onSubmit={submit}>
        <header>
          <h2 id="editorTitle">{label}</h2>
          <button type="button" aria-label="Закрыть" onClick={close}>
            <X />
          </button>
        </header>
        <label>
          {kind === "task" ? "Срок выполнения" : "Дата"}
          <input
            name="date"
            type="date"
            required
            {...dateRange}
            defaultValue={previous?.date || m.planDate}
          />
        </label>
        {kind === "lesson" && (
          <div className="lessonTime">
            <label>
              Начало
              <input
                name="start"
                type="time"
                required
                defaultValue={lesson?.start || "08:30"}
              />
            </label>
            <label>
              Конец
              <input
                name="end"
                type="time"
                required
                defaultValue={lesson?.end || "10:00"}
              />
            </label>
          </div>
        )}
        <label>
          {kind === "lesson"
            ? "Тема"
            : kind === "task"
              ? "Что сделать"
              : "Текст заметки"}
          <textarea
            name="title"
            rows={kind === "note" ? 4 : 2}
            required
            maxLength={kind === "note" ? 3000 : 300}
            defaultValue={old?.title}
          />
        </label>
        {kind === "lesson" && (
          <>
            <label>
              Кто проводит
              <input
                name="teacher"
                required
                maxLength={100}
                defaultValue={lesson?.teacher}
              />
            </label>
            <label>
              Где проходит
              <input
                name="place"
                required
                maxLength={150}
                defaultValue={lesson?.place}
              />
            </label>
          </>
        )}
        {kind === "task" && (
          <label>
            Курсант
            <select
              name="memberId"
              required
              defaultValue={task?.memberId || person}
            >
              <option value="">Выберите курсанта</option>
              <People model={m} />
            </select>
          </label>
        )}
        {kind === "lesson" && <LessonFields lesson={lesson} />}
        <p>Запись видят все участники взвода.</p>
        {error && <p role="alert">{error}</p>}
        <footer>
          {old && (
            <button
              type="button"
              aria-label="Удалить запись"
              onClick={() => {
                if (!confirm("Удалить запись из общего плана?")) return;
                try {
                  m.saveEntry(previous, null);
                  close();
                } catch (err) {
                  setError(err.message);
                }
              }}
            >
              <Trash2 size={20} />
            </button>
          )}
          <button className="planPrimary" disabled={busy} type="submit">
            Сохранить
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export function Planner({ model: m }: Props) {
  const [shared, setShared] = useState(false);
  const [person, setPerson] = useState("");
  const [status, setStatus] = useState("");
  const [draft, edit] = useState<Draft | null>(null);
  const swipe = useRef<number[]>([]);
  const date = m.planDate;
  const list = entries(m.schedules[date]);
  const tasks = shared
    ? board(
        m.schedules,
        person,
        ["open", "done"].includes(status) ? status : "",
      ).filter(
        ({ item }) =>
          !status ||
          status === "open" ||
          status === "done" ||
          (item.kind === "task" &&
            !item.done &&
            (item.stage || "assigned") === status),
      )
    : [];
  const canEdit = m.isUserAdmin;
  function row({ date: day, item }: DatedEntry) {
    const done = item.kind === "task" && item.done;
    const Icon = done ? CircleCheck : Circle;
    const overdue = !done && day < m.todayISO;
    const member =
      item.kind === "task" &&
      m.members.find((p) => String(p.id) === item.memberId);
    return (
      <li key={day + item.id} className={done ? "finished" : ""}>
        {item.kind === "lesson" && (
          <div className="hours">
            <b>{item.start}</b>
            <small>{item.end}</small>
          </div>
        )}
        {item.kind === "task" && (
          <button
            className="planCheck"
            aria-label={
              (done ? "Вернуть в работу" : "Выполнить") + " · " + item.title
            }
            aria-pressed={done}
            disabled={!canEdit}
            onClick={() => {
              try {
                m.saveEntry(
                  { date: day, item },
                  {
                    date: day,
                    item: {
                      ...item,
                      done: !done,
                      stage: done ? "active" : "done",
                    },
                  },
                );
              } catch (err) {
                m.showToast(err.message);
              }
            }}
          >
            <Icon size={23} />
          </button>
        )}
        <div className="entryText">
          <b
            style={
              item.kind === "lesson"
                ? {
                    borderLeft: "4px solid " + (item.color || "#008e92"),
                    paddingLeft: 6,
                  }
                : undefined
            }
          >
            {item.kind === "lesson" && item.cancelled && "Отменено · "}
            {item.title}
          </b>
          {item.kind === "lesson" && (
            <>
              {item.notes && <p>{item.notes}</p>}
              {item.homework && <p>ДЗ · {item.homework}</p>}
              <FileLink file={item.file} />
            </>
          )}
          {item.kind === "task" && (
            <TaskFlow model={m} item={item} date={day} />
          )}
          {item.kind === "lesson" && (
            <>
              <small>
                <UserRound />
                {item.teacher}
              </small>
              <small>
                <MapPin />
                {item.place}
              </small>
            </>
          )}
          {item.kind === "task" && (
            <>
              <small>
                <UserRound />
                {member ? m.getName(member.id) : "Курсант удалён"}
              </small>
              {(shared || overdue) && (
                <small className={overdue ? "pastDue" : ""}>
                  <CalendarDays />
                  {overdue ? "Просрочено · " : ""}
                  {day === m.todayISO
                    ? "Сегодня"
                    : formatRuDate(day) + " " + day.slice(0, 4)}
                </small>
              )}
            </>
          )}
        </div>
        {canEdit && (
          <button
            aria-label={"Изменить · " + item.title}
            onClick={() =>
              edit({ kind: item.kind, previous: { date: day, item } })
            }
          >
            <Pencil size={17} />
          </button>
        )}
      </li>
    );
  }
  return (
    <div
      className="planner"
      onTouchStart={(e) => {
        swipe.current =
          shared ||
          draft ||
          e.touches.length !== 1 ||
          (e.target as HTMLElement).closest(
            "input,textarea,select,dialog,.scrollDuty",
          )
            ? []
            : [e.touches[0].clientX, e.touches[0].clientY];
      }}
      onTouchEnd={(e) => {
        const [x, y] = swipe.current;
        swipe.current = [];
        const dx = e.changedTouches[0].clientX - x;
        if (Math.abs(dx) > 75 && Math.abs(e.changedTouches[0].clientY - y) < 32)
          m.setPlanDate(addDaysISO(date, dx < 0 ? 1 : -1));
      }}
    >
      <div className="planSwitch">
        <button aria-pressed={!shared} onClick={() => setShared(false)}>
          <CalendarDays />
          План дня
        </button>
        <button aria-pressed={shared} onClick={() => setShared(true)}>
          <ClipboardList />
          Доска задач
        </button>
      </div>
      {shared ? (
        <section className="planGroup group-task">
          <header>
            <h2>Все даты · {tasks.length}</h2>
            {canEdit && (
              <button
                className="planPrimary"
                onClick={() => edit({ kind: "task" })}
              >
                <Plus />
                Поручение
              </button>
            )}
          </header>
          <div className="boardFilters">
            <select
              aria-label="Фильтр по курсанту"
              value={person}
              onChange={(e) => setPerson(e.target.value)}
            >
              <option value="">Все курсанты</option>
              <People model={m} />
            </select>
            <select
              aria-label="Статус"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Все статусы</option>
              <option value="open">Все незавершённые</option>
              <option value="assigned">Назначено</option>
              <option value="active">В работе</option>
              <option value="review">На проверке</option>
              <option value="done">Выполнены</option>
            </select>
          </div>
          {tasks.length ? (
            <ul>{tasks.map(row)}</ul>
          ) : (
            <p>
              {person || status
                ? "Нет задач с такими фильтрами"
                : "Поручений пока нет"}
            </p>
          )}
        </section>
      ) : (
        <>
          {canEdit && <ManualSchedule m={m} />}
          <StudyWeek model={m} />
          <Library m={m} />
          {canEdit && <Scan m={m} />}
          <div key={date} className="planDate">
            <button
              aria-label="Предыдущий день"
              disabled={date <= dateRange.min}
              onClick={() => m.setPlanDate(addDaysISO(date, -1))}
            >
              <ChevronLeft />
            </button>
            <label>
              <CalendarDays size={18} />
              {formatRuDate(date)} {date.slice(0, 4)}
              <input
                type="date"
                aria-label="Дата плана"
                value={date}
                {...dateRange}
                onChange={(e) => {
                  if (e.target.value && e.target.validity.valid)
                    m.setPlanDate(e.target.value);
                }}
              />
            </label>
            <button
              aria-label="Следующий день"
              disabled={date >= dateRange.max}
              onClick={() => m.setPlanDate(addDaysISO(date, 1))}
            >
              <ChevronRight />
            </button>
            {date !== m.todayISO && (
              <button
                className="returnToday"
                onClick={() => m.setPlanDate(m.todayISO)}
              >
                Сегодня
              </button>
            )}
          </div>
          <Warnings m={m} date={date} />
          {groups.map(({ name, kind, icon: Glyph, empty }) => {
            const items = list.filter((e) => e.kind === kind).sort(byTime);
            return (
              <section key={kind} className={"planGroup group-" + kind}>
                <header>
                  <h2>
                    <i>
                      <Glyph />
                    </i>
                    {name} <small>{items.length}</small>
                  </h2>
                  {canEdit && (
                    <button
                      aria-label={"Добавить · " + name}
                      onClick={() => edit({ kind })}
                    >
                      <Plus />
                    </button>
                  )}
                </header>
                {items.length ? (
                  <ul>{items.map((item) => row({ date, item }))}</ul>
                ) : (
                  <p>{empty}</p>
                )}
              </section>
            );
          })}
        </>
      )}
      {draft && canEdit && (
        <Editor
          model={m}
          draft={draft}
          person={shared ? person : ""}
          close={() => edit(null)}
        />
      )}
    </div>
  );
}
