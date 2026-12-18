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
  if (kind === "post") {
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
    hub.posts = [post, ...(hub.posts || [])];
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
    task.thread = [...(task.thread || []), note];
    summary = stages[next] + " · " + task.title.slice(0, 60);
  } else if (kind === "ack") {
    check(
      me &&
        (day?.slots?.some((s) => s.id === id && s.memberId === me.id) ||
          (id === "battery" && day?.batteryDutyIds?.includes(me.id))),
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
        a.memberId === me.id &&
        b.memberId &&
        b.memberId !== a.memberId &&
        !a.isPenalty &&
        !b.isPenalty,
    );
    const swaps = (hub.swaps ??= []);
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
  } else if (kind === "swapReply") {
    const swap = hub.swaps?.find((x) => x.id === id);
    check(
      swap &&
        ((swap.status === "pending" && swap.peer === who) ||
          (!input.accept &&
            ["pending", "agreed"].includes(swap.status) &&
            (role === "owner" || who === swap.from))),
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
      posts: posts.filter((p) => !p.hidden),
      swaps: swaps.filter((s) => id && (id === s.from || id === s.peer)),
      acks: Object.fromEntries(
        Object.entries(acks).filter(([, v]) => v.who === id),
      ),
    },
  };
}
