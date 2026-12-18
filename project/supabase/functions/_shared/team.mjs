import { countDay, restriction } from "./limits.mjs";
import { classes, shifts, intervals, overnight } from "./day.mjs";
export function commands(role, me, people, swap) {
  if (role === "owner") return true;
  if (!me || [swap.from, swap.peer].includes(String(me.id))) return false;
  return (
    role === "deputy" ||
    (role === "leader" &&
      me.squad != null &&
      [swap.from, swap.peer].every((id) =>
        people.some(
          (p) => String(p.id) === id && String(p.squad) === String(me.squad),
        ),
      ))
  );
}
function approveSwap(schedules, hub, swap, today, find) {
  const { date, to, slot, other, from, peer } = swap;
  const a = schedules[date]?.slots?.find((s) => s.id === slot);
  const b = schedules[to]?.slots?.find((s) => s.id === other);
  check(
    date >= today &&
      to >= today &&
      a &&
      b &&
      !a.isPenalty &&
      !b.isPenalty &&
      String(a.memberId) === from &&
      String(b.memberId) === peer,
  );
  [a.memberId, b.memberId] = [b.memberId, a.memberId];
  const rules = hub.rules || {};
  for (const [d, job] of [
    [date, a],
    [to, b],
  ]) {
    const person = find(job.memberId);
    const offset = (n) =>
      new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
    check(
      person?.status === "ACTIVE" &&
        !person.absences?.some((x) => d >= x.from && d <= x.to) &&
        !schedules[offset(-1)]?.batteryDutyIds?.includes(person.id) &&
        !restriction(schedules, d, person, job.title, rules),
    );
    const list = shifts(schedules[d], String(person.id), rules);
    check(list.length === 1);
    for (const n of overnight(list[0]) ? [0, 1] : [0]) {
      const date = offset(n),
        current = schedules[date];
      const spans = intervals(
        current,
        schedules[offset(n - 1)],
        String(person.id),
        rules,
      );
      const span = spans.find((x) => x.id === job.id && !!x.continued === !!n);
      if (!span?.start) continue;
      check(!person.absences?.some((x) => date >= x.from && date <= x.to));
      check(
        ![...classes(current), ...spans.filter((x) => x !== span)].some(
          (l) => l.start < span.end && span.start < l.end,
        ),
      );
    }
    const monday = -((new Date(d).getUTCDay() + 6) % 7);
    if (rules.weekly)
      check(
        Array.from({ length: 7 }, (_, i) =>
          countDay(schedules[offset(monday + i)], person.id),
        ).reduce((x, y) => x + y, 0) <= rules.weekly,
      );
    Object.assign(job, { locked: true, isManual: true, reason: "Обмен" });
    if (hub.acks) delete hub.acks[d + "/" + job.id];
  }
  swap.status = "approved";
}
export const stages = {
  assigned: "Назначено",
  active: "В работе",
  review: "На проверке",
  done: "Выполнено",
};
export const roles = {
  owner: "Администратор",
  deputy: "Заместитель",
  leader: "Командир отделения",
  cadet: "Курсант",
};
export function dateKey(now, zone = "Europe/Moscow") {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function canReview(role, me, person) {
  return (
    role === "owner" ||
    role === "deputy" ||
    (role === "leader" &&
      me &&
      person &&
      String(me.squad) === String(person.squad))
  );
}
function check(ok) {
  if (!ok) throw Error("Действие недоступно или данные изменились");
}
function clean(value, max = 800) {
  check(typeof value === "string" && value.trim() && value.length <= max);
  return value.trim();
}
export function attachment(file) {
  if (!file) return;
  check(
    typeof file.data === "string" &&
      file.data.length <= 350000 &&
      /^data:(image\/(png|jpeg|webp)|application\/pdf);base64,[a-zA-Z0-9+/]+=*$/.test(
        file.data,
      ),
  );
  return { name: clean(file.name, 160), data: file.data };
}
// Several people can share the same battery duty on one day.
const slotKey = (date, id, who) =>
  id === "battery" ? date + "/battery/" + who : date + "/" + id;
export function acknowledged(acks, date, id, who) {
  if (!who) return false;
  return (
    acks?.[slotKey(date, id, who)]?.who === who ||
    // Keep the last acknowledgement saved by a 3.0.0 client.
    (id === "battery" && acks?.[date + "/battery"]?.who === who)
  );
}
export function respond(state, actor, input, today) {
  const { memberId, role } = actor,
    { kind, date, id } = input;
  const schedules = structuredClone(state.schedules),
    hub = structuredClone(state.hub || {});
  const find = (id) => state.members.find((m) => String(m.id) === String(id));
  const me = memberId ? find(memberId) : undefined;
  check(me || role === "owner");
  const who = String(me?.id ?? "admin"),
    now = Date.now(),
    key = crypto.randomUUID();
  const day = schedules[date];
  let summary = "";
  if (kind === "portrait") {
    check(me);
    const portraits = (hub.portraits ??= {});
    if (input.photo === null) delete portraits[who];
    else {
      check(
        typeof input.photo === "string" &&
          input.photo.length <= 48000 &&
          /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(input.photo),
      );
      portraits[who] = input.photo;
    }
    summary = "Фотография профиля обновлена";
  } else if (kind === "post") {
    check(["owner", "deputy", "leader"].includes(role));
    const options = (input.options || []).map((x) => clean(x, 90));
    check(
      options.length !== 1 &&
        options.length <= 8 &&
        new Set(options).size === options.length,
    );
    check(
      !input.until ||
        (/^\d{4}-\d\d-\d\d$/.test(input.until) && input.until >= today),
    );
    const post = {
      id: key,
      author: who,
      title: clean(input.title),
      options,
      until: input.until || "",
      urgent: !!input.urgent,
      pinned: !!input.pinned,
      reads: [],
      votes: {},
      now,
    };
    const live = (hub.posts || []).filter(
      (p) => !p.hidden && (!p.until || p.until >= today),
    );
    if (live.length >= 200) throw Error("Скройте старые объявления");
    hub.posts = [post, ...live];
    summary = "Объявление опубликовано";
  } else if (["vote", "read", "hide", "pin"].includes(kind)) {
    const post = hub.posts?.find((p) => p.id === id);
    check(post && !post.hidden);
    if (kind === "hide" || kind === "pin") {
      check(
        role === "owner" ||
          role === "deputy" ||
          (role === "leader" && post.author === who),
      );
      if (kind === "hide") post.hidden = true;
      else post.pinned = !post.pinned;
    } else {
      check(!post.until || post.until >= today);
      if (kind === "vote") {
        check(Number.isInteger(input.vote) && !!post.options[input.vote]);
        post.votes[who] = input.vote;
      }
      if (!post.reads.includes(who)) post.reads.push(who);
    }
    summary = "Объявление обновлено";
  } else if (kind === "task") {
    const task = day?.planner?.find((x) => x.kind === "task" && x.id === id);
    check(task);
    const mine = !!me && String(task.memberId) === who;
    const stage = task.done ? "done" : task.stage || "assigned";
    const review = canReview(role, me, find(task.memberId));
    check(mine || review);
    const next = input.stage || stage;
    if (next !== stage) {
      check(
        (mine &&
          ((stage === "assigned" && next === "active") ||
            (stage === "active" && next === "review"))) ||
          (review && stage === "review" && ["done", "active"].includes(next)),
      );
    }
    check(next !== stage || input.comment || input.file);
    task.stage = next;
    task.done = next === "done";
    const note = {
      who,
      now,
      stage: next,
      comment: input.comment ? clean(input.comment) : "",
      file: attachment(input.file),
    };
    if (task.thread?.length >= 200)
      throw Error("Достигнут предел записей поручения");
    task.thread = [...(task.thread || []), note];
    summary = stages[next] + " · " + task.title.slice(0, 60);
  } else if (kind === "ack") {
    check(
      me &&
        (day?.slots?.some((s) => s.id === id && String(s.memberId) === who) ||
          (id === "battery" && day?.batteryDutyIds?.map(String).includes(who))),
    );
    const list = (hub.acks ??= {});
    list[slotKey(date, id, who)] = { who, now };
    summary = "Назначение подтверждено";
  } else if (kind === "swap") {
    const a = day?.slots?.find((s) => s.id === id),
      b = schedules[input.to]?.slots?.find((s) => s.id === input.other);
    check(
      me &&
        date >= today &&
        input.to >= today &&
        a &&
        b &&
        String(a.memberId) === who &&
        b.memberId &&
        String(b.memberId) !== String(a.memberId) &&
        !a.isPenalty &&
        !b.isPenalty,
    );
    const swaps = (hub.swaps = (hub.swaps || []).filter(
      (s) => s.date >= today && s.to >= today,
    ));
    if (swaps.length >= 500) throw Error("Слишком много заявок");
    check(!swaps.some((x) => x.from === who && x.status === "pending"));
    swaps.unshift({
      id: key,
      date,
      slot: id,
      from: who,
      to: input.to,
      other: b.id,
      peer: String(b.memberId),
      status: "pending",
    });
    summary = "Запрошен обмен";
  } else if (kind === "approveSwap") {
    const swap = hub.swaps?.find((x) => x.id === id);
    check(swap?.status === "agreed" && commands(role, me, state.members, swap));
    approveSwap(schedules, hub, swap, today, find);
    summary = "Обмен утверждён";
  } else if (kind === "swapReply") {
    const swap = hub.swaps?.find((x) => x.id === id);
    check(
      swap &&
        ((swap.status === "pending" && swap.peer === who) ||
          (!input.accept &&
            ["pending", "agreed"].includes(swap.status) &&
            (commands(role, me, state.members, swap) || who === swap.from))),
    );
    swap.status = input.accept ? "agreed" : "rejected";
    summary = input.accept ? "Обмен согласован" : "Обмен отклонён";
  } else check(false);
  return { schedules, hub, summary };
}

// Do not copy administrators' logs, personnel details or review files into the public board.
export function participantView(state, account) {
  const members = state.members.map(
    ({ id, squad, fullName, status, absences }) => ({
      id,
      squad,
      fullName,
      status,
      absences: (absences || []).map(({ from, to }) => ({ from, to })),
    }),
  );
  const find = (id) => members.find((m) => String(m.id) === id);
  const id = account.member_id,
    me = find(id);
  const schedules = structuredClone(state.schedules);
  for (const day of Object.values(schedules))
    for (const item of day.planner || []) {
      if (
        item.kind === "task" &&
        item.memberId !== id &&
        !canReview(account.duty_role, me, find(item.memberId))
      )
        delete item.thread;
    }
  const { rules, posts = [], swaps = [], acks = {} } = state.hub || {};
  return {
    members,
    schedules,
    taskTemplates: state.taskTemplates,
    logs: [],
    backups: [],
    hub: {
      rules,
      portraits:
        id && state.hub?.portraits?.[id]
          ? { [id]: state.hub.portraits[id] }
          : {},
      posts: posts
        .filter((p) => !p.hidden)
        .map((p) =>
          ["leader", "deputy"].includes(account.duty_role)
            ? p
            : {
                ...p,
                readCount: p.reads.length,
                reads: p.reads.filter((x) => x === id),
              },
        ),
      swaps: swaps.filter(
        (s) =>
          id &&
          (id === s.from ||
            id === s.peer ||
            commands(account.duty_role, me, members, s)),
      ),
      acks: Object.fromEntries(
        Object.entries(acks).filter(([, v]) => v.who === id),
      ),
    },
  };
}
