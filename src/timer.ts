import type { Badge, Json, TaskId } from "@nexttodo/plugin";

/** The modes that count down: a focus, and its two breaks. */
export type FocusMode = "focus" | "short" | "long";
/** `watch` counts up instead: a stopwatch for a long stretch of study, started and ended by the user. */
export type Mode = FocusMode | "watch";
const FOCUS_MODES: FocusMode[] = ["focus", "short", "long"];

/** Minutes of each mode, and after how many focuses in a day the break is a long one. */
export type Lengths = Record<FocusMode, number> & { every: number };
/** The user's, from the settings page: the lengths, whether the next starts as one ends (`auto`), and whether NextTodo's
 * window comes to the front then. */
export type Settings = Lengths & { auto: boolean; window: boolean };
export const LIMITS: Record<keyof Lengths, { min: number; max: number; default: number }> = {
  focus: { min: 1, max: 180, default: 25 },
  short: { min: 1, max: 60, default: 5 },
  long: { min: 1, max: 60, default: 15 },
  every: { min: 2, max: 10, default: 4 },
};

/** A focus or a break counting down: running, it ends at `endsAt`; paused, `left` milliseconds are left;
 * not started yet, `left` is null: the mode's whole length, as set when it starts, which `ms` keeps then. `ms` is
 * null before, and where a version before 1.3 wrote the timer. */
export type Countdown = { id: string; mode: FocusMode; task: TaskId | null; left: number | null; endsAt: number | null; ms: number | null };

/** The stopwatch: running from `from`; paused, `spent` milliseconds are kept; not started, both are null
 * and 0. Its `id` is made with it, for the session it ends to be kept once, as `watch:<id>`. */
export type Stopwatch = { id: string; mode: "watch"; task: TaskId | null; from: number | null; spent: number };

/** The timer, kept in the plugin's data: it runs on, and shows the same on every device. */
export type Timer = Countdown | Stopwatch;

/** A focus that ran its time, on `task`, ended `at`, in milliseconds, having run `ms`: null where a version before
 * 1.3 kept it, the focus's length as set now. */
type Done = { task: TaskId | null; at: number; ms: number | null };
/** A stopwatch session: `task`, ended `at`, having run `ms` milliseconds. */
type Session = { task: TaskId | null; at: number; ms: number };

/** The time on the card: the words before it, itself, and those after. */
type CardTime = [before: string, time: string, after: string];

const TEXT = {
  zh: {
    focus: "专注",
    short: "短休息",
    long: "长休息",
    watch: "正计时",
    start: "开始",
    pause: "暂停",
    resume: "继续",
    reset: "重置",
    skip: "跳过",
    end: "结束并记下",
    pick: "选择要专注的事项",
    change: "更换事项",
    stop: "放弃正在进行的计时？",
    stopWatch: "结束这次正计时并切换？满 1 分钟或写了话的计入今天",
    focusEnd: "专注结束",
    restBody: (n: number) => `请休息 ${n} 分钟`,
    restEnd: "休息结束",
    restEndBody: "可开始下一个番茄",
    minutes: "分钟",
    pomodoros: "个番茄",
    lengths: "时长",
    every: "长休息间隔",
    everySub: "每完成几个番茄长休息一次",
    auto: "自动开始下一段",
    autoSub: "专注和休息自动接上，长休息后停下",
    shown: "计时时显示在“接下来”顶部，未计时时不占位置",
    ends: "到点时",
    window: "打开窗口",
    windowSub: "专注和休息结束时，把 NextTodo 的窗口放到最前面",
    focused: (span: string, n: number) => (n ? `今天专注 ${span} · ${n} 个番茄` : `今天专注 ${span}`),
    none: "今天还没有专注",
    today: "今天",
    yesterday: "昨天",
    spent: (span: string, n: number) => (n ? `专注 ${span} · ${n} 个番茄` : `专注 ${span}`),
    nothing: "还没有专注",
    earlier: "更早的记录",
    later: "更晚的记录",
    watched: (span: string) => `正计时 ${span}`,
    card: "专注计时",
    until: (time: string): CardTime => ["到 ", time, ""],
    since: (time: string): CardTime => ["", time, " 起"],
    left: (clock: string): CardTime => ["剩 ", clock, ""],
    whole: (n: number): CardTime => ["", String(n), " 分钟"],
    cardEnd: "结束",
    cardToday: (span: string) => `今天 ${span}`,
    cardCount: (n: number) => ` · ${n} 个番茄`,
    noTask: "没有选事项",
    deleted: "已删除的事项",
    noteNow: "记一句这一轮在做什么",
    noteDone: "记一句刚才这一轮做了什么",
    note: "记一句",
    sessionEnd: (n: string) => `本次计时 ${n}`,
    tooShort: "不足 1 分钟，没有记下",
    span: (ms: number) => {
      const total = Math.max(0, Math.round(ms / 1000));
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      return h ? `${h} 小时 ${m} 分` : m ? `${m} 分` : `${total} 秒`;
    },
  },
  en: {
    focus: "Focus",
    short: "Short break",
    long: "Long break",
    watch: "Stopwatch",
    start: "Start",
    pause: "Pause",
    resume: "Resume",
    reset: "Reset",
    skip: "Skip",
    end: "Stop and keep",
    pick: "Pick a task to focus on",
    change: "Change task",
    stop: "Stop the running timer?",
    stopWatch: "End this stopwatch and switch? A minute or more, or any with a note, goes into today",
    focusEnd: "Focus done",
    restBody: (n: number) => (n === 1 ? "Take a 1-minute break" : `Take a ${n}-minute break`),
    restEnd: "Break over",
    restEndBody: "Start the next pomodoro",
    minutes: "min",
    pomodoros: "pomodoros",
    lengths: "Lengths",
    every: "Long break every",
    everySub: "How many pomodoros before a long break",
    auto: "Start the next by itself",
    autoSub: "Focuses and breaks follow each other, till a long break ends",
    shown: "While it runs, the timer shows at the top of Next, and takes no room there otherwise",
    ends: "When time's up",
    window: "Open the window",
    windowSub: "Bring NextTodo's window to the front as a focus or a break ends",
    focused: (span: string, n: number) => (n ? `${span} focused today · ${n === 1 ? "1 pomodoro" : `${n} pomodoros`}` : `${span} focused today`),
    none: "Nothing focused today yet",
    today: "Today",
    yesterday: "Yesterday",
    spent: (span: string, n: number) => (n ? `${span} focused · ${n === 1 ? "1 pomodoro" : `${n} pomodoros`}` : `${span} focused`),
    nothing: "Nothing focused yet",
    earlier: "Earlier records",
    later: "Later records",
    watched: (span: string) => `Stopwatch ${span}`,
    card: "Focus timer",
    until: (time: string): CardTime => ["Until ", time, ""],
    since: (time: string): CardTime => ["Since ", time, ""],
    left: (clock: string): CardTime => ["", clock, " left"],
    whole: (n: number): CardTime => ["", String(n), " min"],
    cardEnd: "End",
    cardToday: (span: string) => `Today ${span}`,
    cardCount: (n: number) => ` · ${n === 1 ? "1 pomodoro" : `${n} pomodoros`}`,
    noTask: "No task",
    deleted: "Deleted task",
    noteNow: "A note on what this round is for",
    noteDone: "A note on the round just done",
    note: "Add a note",
    sessionEnd: (n: string) => `Timed ${n}`,
    tooShort: "Under a minute, not kept",
    span: (ms: number) => {
      const total = Math.max(0, Math.round(ms / 1000));
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      return h ? `${h}h ${m}m` : m ? `${m}m` : `${total}s`;
    },
  },
};
export const say = () => TEXT[nt.context.language];

const freshId = () => crypto.randomUUID().slice(0, 8);
const freshCountdown = (mode: FocusMode, task: TaskId | null): Countdown => ({ id: freshId(), mode, task, left: null, endsAt: null, ms: null });
export const fresh = (mode: Mode, task: TaskId | null): Timer => (mode === "watch" ? { id: freshId(), mode, task, from: null, spent: 0 } : freshCountdown(mode, task));

const isRecord = (v: Json | undefined): v is { [key: string]: Json } => typeof v === "object" && v !== null && !Array.isArray(v);
const taskOf = (v: Json | undefined): TaskId | null => (typeof v === "string" ? (v as TaskId) : null);
const msOf = (v: Json | undefined) => (typeof v === "number" ? v : null);
const doneOf = (v: Json | undefined): Done | undefined => (isRecord(v) && typeof v.at === "number" ? { task: taskOf(v.task), at: v.at, ms: msOf(v.ms) } : undefined);
const sessionOf = (v: Json | undefined): Session | undefined =>
  isRecord(v) && typeof v.at === "number" && typeof v.ms === "number" ? { task: taskOf(v.task), at: v.at, ms: v.ms } : undefined;
const noteOf = (v: Json | undefined) => (typeof v === "string" ? v : undefined);

export function settingsOf(value: Json | undefined): Settings {
  const given = isRecord(value) ? value : {};
  const one = (key: keyof Lengths) => {
    const { min, max, default: none } = LIMITS[key];
    const v = given[key];
    return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : none;
  };
  return { focus: one("focus"), short: one("short"), long: one("long"), every: one("every"), auto: given.auto === true, window: given.window === true };
}

function timerOf(value: Json | undefined): Timer {
  if (isRecord(value) && typeof value.id === "string" && (value.left === null || typeof value.left === "number") && (value.endsAt === null || typeof value.endsAt === "number")) {
    const mode = FOCUS_MODES.find((m) => m === value.mode);
    if (mode) return { id: value.id, mode, task: taskOf(value.task), left: value.left, endsAt: value.endsAt, ms: msOf(value.ms) };
  }
  if (isRecord(value) && value.mode === "watch" && typeof value.id === "string" && (value.from === null || typeof value.from === "number") && typeof value.spent === "number") {
    return { id: value.id, mode: "watch", task: taskOf(value.task), from: value.from, spent: value.spent };
  }
  return fresh("focus", null);
}

export const state = {
  settings: settingsOf(undefined),
  timer: fresh("focus", null),
  /** The focuses done, by their key; each written once and never changed, so read once. */
  done: new Map<string, Done>(),
  /** The stopwatch sessions, by their key, kept the same way. */
  sessions: new Map<string, Session>(),
  /** The day whose rounds are listed, `YYYY-MM-DD`, null for today, past midnight too. */
  day: null as string | null,
  /** The notes on the rounds of today and of that day, and on the one going, by their key, `note:` and the round's id. */
  notes: new Map<string, string>(),
};

/** The day of `time` on this device, `YYYY-MM-DD`. */
function dayOf(time: number) {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const length = (mode: FocusMode) => state.settings[mode] * 60_000;
export const running = () => (state.timer.mode === "watch" ? state.timer.from !== null : state.timer.endsAt !== null);
/** Started and not over: running or paused. */
export const going = () => running() || (state.timer.mode === "watch" ? state.timer.spent > 0 : state.timer.left !== null);

/** Milliseconds the stopwatch has run: what is kept, and what has passed since it was started. */
export function elapsed(): number {
  const timer = state.timer;
  if (timer.mode !== "watch") return 0;
  return timer.spent + (timer.from !== null ? Math.max(0, Date.now() - timer.from) : 0);
}

export const left = ({ endsAt, left, mode }: Countdown) => (endsAt !== null ? Math.max(0, endsAt - Date.now()) : (left ?? length(mode)));

/** The clock: what is left of a focus, or how long the stopwatch has run. */
export function clock() {
  if (state.timer.mode === "watch") {
    const total = Math.floor(elapsed() / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const mm = String(m).padStart(2, "0");
    const ss = String(s).padStart(2, "0");
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }
  const seconds = Math.ceil(left(state.timer) / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/** `HH:MM` of `time`, on this device. */
export function timeOf(time: number) {
  const d = new Date(time);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** How many focuses were done on the day `time` is in. */
const doneOn = (time: number) => {
  const on = dayOf(time);
  return [...state.done.values()].filter((d) => dayOf(d.at) === on).length;
};

/** A focus done or a stopwatch session (`watch`), under its timer's id. */
export type Round = { id: string; task: TaskId | null; at: number; ms: number; watch: boolean };

/** The rounds that ended on `day`, the latest first. */
function roundsOn(day: string): Round[] {
  const done = [...state.done].map(([key, d]): Round => ({ id: key.slice("done:".length), task: d.task, at: d.at, ms: d.ms ?? length("focus"), watch: false }));
  const watched = [...state.sessions].map(([key, s]): Round => ({ id: key.slice("watch:".length), ...s, watch: true }));
  return [...done, ...watched].filter((r) => dayOf(r.at) === day).sort((a, b) => b.at - a.at);
}

export const roundsToday = () => roundsOn(dayOf(Date.now()));

/** The rounds of the day listed. */
export const roundsListed = () => (state.day === null ? roundsToday() : roundsOn(state.day));

/** The days to list on either side of the one listed: the nearest before it with rounds, and the nearest after it, today with
 * none yet too. */
export function daysBeside(): { earlier: string | undefined; later: string | undefined } {
  const today = dayOf(Date.now());
  const listed = state.day ?? today;
  const days = [...new Set([...state.done.values(), ...state.sessions.values()].map((r) => dayOf(r.at)).concat(today))].sort();
  return { earlier: days.filter((d) => d < listed).at(-1), later: days.find((d) => d > listed && d <= today) };
}

/** Lists the rounds of `day`, with their notes. */
export async function listDay(day: string) {
  state.day = day === dayOf(Date.now()) ? null : day;
  state.notes = await notesShown(await nt.storage.keys());
  await draw();
}

/** What the day listed is called: `昨天`, or `12月28日 周一`, with its year unless it is this one. */
export function dayListed() {
  const t = say();
  if (state.day === null) return t.today;
  const now = new Date();
  if (state.day === dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime())) return t.yesterday;
  const [y, m, d] = state.day.split("-").map(Number);
  const on = new Date(y, m - 1, d);
  const zh = nt.context.language === "zh";
  const as = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(zh ? "zh-CN" : "en-US", options).format(on);
  const date: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", ...(y !== now.getFullYear() && { year: "numeric" }) };
  return zh ? `${as(date)} ${as({ weekday: "short" })}` : as({ ...date, weekday: "short" });
}

export const noteOn = (round: string) => state.notes.get(`note:${round}`) ?? "";

/** The round the note box is for: the focus or the stopwatch going, or in a break, the one that ended last today. */
export function noteRound(): string | null {
  const { timer } = state;
  if (timer.mode === "focus" || timer.mode === "watch") return going() ? timer.id : null;
  return roundsToday()[0]?.id ?? null;
}

/** Keeps `text` as the note on `round`: under a key of its own, the round's record being written once, as it ends.
 * A round given up keeps its note, unread from then on: a device can't tell one given up from one another device
 * ended meanwhile. */
export async function keepNote(round: string, text: string) {
  const key = `note:${round}`;
  const note = text.trim();
  if (note === noteOn(round)) return;
  if (note) state.notes.set(key, note);
  else state.notes.delete(key);
  await (note ? nt.storage.set(key, note) : nt.storage.remove(key));
}

/** The break after the focus that is its day's `n`th. */
const restAfter = (n: number): FocusMode => (n % state.settings.every === 0 ? "long" : "short");

let draw: () => unknown = () => {};

/** Says `text` where the timer is on show: in the background, no one is looking at it. */
const toast = async (text: string) => {
  if (nt.context.place !== "background") await nt.ui.toast(text);
};

/** Writes `text` on `on`, unless it says so already: a button whose words are replaced as it is pressed, drawn again as the note
 * box is left say, gets no click. */
export const write = (on: Element, text: string) => {
  if (on.textContent !== text) on.textContent = text;
};

/** What this frame last asked for, where NextTodo before 1.2 can't list what waits. */
let reminded: string | undefined;

/** This device's notification at the end of the timer as it is now: one while it runs, none otherwise. Set
 * again whenever the timer changes, here or on another device, for a pause there to take back the one
 * here; once as a frame opens; and by the background once a minute, which hears of no change. The
 * stopwatch never ends by itself, so it has none. */
async function remind() {
  if (!nt.context.can.notify) return;
  const timer = state.timer;
  const { mode } = timer;
  const endsAt = timer.mode === "watch" ? null : timer.endsAt;
  const t = say();
  const [title, body] = mode === "focus" ? [t.focusEnd, t.restBody(state.settings[restAfter(doneOn(endsAt ?? Date.now()) + 1)])] : [t.restEnd, t.restEndBody];
  // As it waits, asked for by the other frames here and the background too: written only where it differs, as writing
  // is limited. Not known (null) on NextTodo before 1.2, which can't list it.
  const waiting = "list" in nt.notify ? ((await nt.notify.list()).find((n) => n.id === "end") ?? false) : null;
  if (waiting === null) {
    // Which has no reminder card nor window: once for each change, from the pages alone, which take up an end come
    // before they ask.
    const by = endsAt === null ? "" : `${endsAt} ${title} ${body}`;
    if (by === reminded) return;
    reminded = by;
    return endsAt === null ? nt.notify.cancel("end") : nt.notify.schedule({ id: "end", at: endsAt, title, body });
  }
  // Come by the time the list came, or run out unseen (a page takes it up as it opens), it isn't asked for again nor
  // taken back, on the reminder card say; one waiting for another time is another timer's, as before a pause.
  if (endsAt === null || endsAt <= Date.now()) {
    if (waiting && waiting.at !== endsAt) await nt.notify.cancel("end");
    return;
  }
  // Where the user turned it on and the device can, the window comes to the front too.
  const front = state.settings.window && nt.context.can.notifyWindow;
  if (waiting && waiting.at === endsAt && waiting.title === title && waiting.body === body && (waiting.window ?? false) === front) return;
  await nt.notify.schedule({ id: "end", at: endsAt, title, body, ...(front && { window: true }) });
}

async function save(next: Timer) {
  state.timer = next;
  await nt.storage.set("timer", next);
  await remind();
  await draw();
  await putCard().catch(later);
}

/** `task` while it is there: deleted, the page shows none picked, and what starts then is on none. */
const there = async (task: TaskId | null) => (task && (await nt.data()).tasks.some((t) => t.id === task) ? task : null);

/** Goes on with the timer paused; one not started yet starts under a new id, its session's own however many
 * devices start it offline. */
export async function start() {
  const timer = going() ? state.timer : fresh(state.timer.mode, await there(state.timer.task));
  if (timer.mode === "watch") return save({ ...timer, from: Date.now() });
  const ms = left(timer);
  // From its beginning, a countdown keeps its whole length, which a later change of the settings doesn't change.
  return save({ ...timer, endsAt: Date.now() + ms, ms: timer.left === null ? ms : timer.ms });
}
export function pause() {
  const timer = state.timer;
  return save(timer.mode === "watch" ? { ...timer, spent: elapsed(), from: null } : { ...timer, left: left(timer), endsAt: null });
}

/** Puts `next` in place of the timer, keeping the stopwatch's session first if it ran long enough to be one, or has a
 * note, which would be lost with it. Kept, a session is over: one kept already, on another device or before this page was
 * closed halfway, is neither kept again nor shown going on (`load`). */
async function replace(next: Timer) {
  const timer = state.timer;
  const ms = elapsed();
  const key = `watch:${timer.id}`;
  const ended = timer.mode === "watch" && ms > 0 && !state.sessions.has(key);
  const keep = ended && (ms >= 60_000 || noteOn(timer.id) !== "");
  if (keep) {
    const record: Session = { task: timer.task, at: Date.now(), ms };
    await nt.storage.set(key, record);
    state.sessions.set(key, record);
  }
  await save(next);
  if (ended) await toast(keep ? say().sessionEnd(say().span(ms)) : say().tooShort);
}

/** Whether the timer going may be given up: the user agrees, and it is still the one asked about, not one
 * another device started meanwhile. */
async function agreed() {
  if (!going()) return true;
  const { id, mode } = state.timer;
  const t = say();
  return (await nt.ui.confirm(mode === "watch" ? t.stopWatch : t.stop)) && state.timer.id === id;
}

/** Ends the stopwatch, keeping the session it was; a focus from the start; a break given up, for the next
 * focus. */
export const reset = () => replace(fresh(state.timer.mode === "watch" ? "watch" : "focus", state.timer.task));

/** Another mode, from the start, once the user agrees to give up the timer going. */
export async function switchTo(mode: Mode) {
  if (!(await agreed())) return void draw();
  await replace(fresh(mode, state.timer.task));
}

export const focusOn = (task: TaskId) => save({ ...state.timer, task });

/** A focus on `task` running, as its menu item asks: going on with one paused on it, or, once the user agrees
 * to give up another timer going, a new one. */
export async function startOn(task: TaskId) {
  const same = state.timer.mode === "focus" && state.timer.task === task;
  if (same && running()) return;
  if (!same) {
    if (!(await agreed())) return;
    await replace(fresh("focus", task));
  }
  await start();
}

/** How long after its end a time is still seen ending as it ends: the background looks once a minute. */
const AT_ONCE = 60_000;

/** `next`, after `ended`, going already where the user has it start by itself: a break from where the focus ended, with rest
 * taken since, a focus only as a short break ends. Not after a long one: a timer left alone would go on for good. Its id counts on
 * from the one before, `1a2b3c4d.1`: devices going on apart, one offline, go on with the same, kept as done once. */
function straightOn(ended: Countdown & { endsAt: number }, next: Countdown): Countdown {
  const { auto } = state.settings;
  if (!auto || (next.mode === "focus" && !(ended.mode === "short" && Date.now() - ended.endsAt < AT_ONCE))) return next;
  const ms = length(next.mode);
  const [first, n = "0"] = ended.id.split(".");
  return { ...next, id: `${first}.${Number(n) + 1}`, endsAt: ended.endsAt + ms, ms };
}

let finishing = false;
/** Whether the data changed while a time was ending here, to be read again after. */
let changed = false;

/** Whether `now`, the timer as kept, is still the one that ran out here: not paused, put off or ended
 * elsewhere since. */
const ranOut = (now: Timer): now is Countdown & { endsAt: number } => now.mode !== "watch" && now.id === state.timer.id && now.endsAt !== null && now.endsAt <= Date.now();

/** The timer as kept, gone on from what this frame had. */
async function takeUp(now: Timer) {
  state.timer = now;
  await remind();
  await draw();
}

/** Ends the time that ran out, unless another device has gone on since; a focus is kept as done under its
 * timer's id: written again by another device or page, or after a page closed halfway, it is the same key
 * with the same value. */
async function finish() {
  if (finishing) return;
  finishing = true;
  try {
    const ended = timerOf(await nt.storage.get("timer"));
    if (!ranOut(ended)) return await takeUp(ended);
    let next = freshCountdown("focus", await there(ended.task));
    if (ended.mode === "focus") {
      const key = `done:${ended.id}`;
      const record: Done = { task: ended.task, at: ended.endsAt, ms: ended.ms ?? length("focus") };
      await nt.storage.set(key, record);
      state.done.set(key, record);
      const rest = restAfter(doneOn(record.at));
      // Seen ending only after its break would be over too, no page having been open: on to the next focus.
      if (Date.now() - record.at < length(rest)) next = freshCountdown(rest, ended.task);
    }
    // Moved on meanwhile by another page here, its break started say, which this would undo.
    const now = timerOf(await nt.storage.get("timer"));
    if (!ranOut(now)) return await takeUp(now);
    await save(straightOn(ended, next));
    if (ended.mode === "focus") await showCounts();
    if (Date.now() - ended.endsAt < AT_ONCE) await toast(ended.mode === "focus" ? say().focusEnd : say().restEnd);
  } finally {
    finishing = false;
    if (changed) void load();
  }
}

/** Whether the countdown running has come to its end. */
const over = () => state.timer.mode !== "watch" && running() && left(state.timer) === 0;

const escaped = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);

/** The time on the card, which stands still: when a countdown running ends, or since when the stopwatch runs; else how much
 * is left, or has run. */
function cardTime(): CardTime {
  const t = say();
  const { timer } = state;
  if (timer.mode === "watch") return timer.from !== null ? t.since(timeOf(timer.from - timer.spent)) : ["", clock(), ""];
  if (timer.endsAt !== null) return t.until(timeOf(timer.endsAt));
  return timer.left !== null ? t.left(clock()) : t.whole(state.settings[timer.mode]);
}

/** What the card was last made of, for every device to see that there is nothing to write: the card itself may be in another
 * device's language. `day` is the day it is of: a device behind, in another time zone, leaves it. */
const MADE = "card";

/** Puts up the card, for the widgets, the computer's panel and other plugins' pages, should it differ: the timer, with
 * buttons for it, and today's focus. It says the day it is of: where nothing runs to bring it up to date, it stays as it
 * was. */
export async function putCard() {
  const { timer } = state;
  const rounds = roundsToday();
  const now = dayOf(Date.now());
  const pomodoros = rounds.filter((r) => !r.watch).length;
  const ms = rounds.reduce((sum, r) => sum + r.ms, 0);
  const task = timer.task ? ((await nt.data()).tasks.find((t) => t.id === timer.task)?.title ?? null) : null;
  // A break to skip, or a stopwatch to end: this one, not another started since.
  const ends = timer.mode === "watch" ? going() : timer.mode !== "focus";
  const time = timer.mode === "watch" ? [timer.from, timer.spent] : [timer.endsAt, timer.left, state.settings[timer.mode]];
  const of = JSON.stringify([pomodoros, ms, timer.mode, time, task, ends && timer.id]);
  const made = await nt.storage.get(MADE);
  if (isRecord(made) && typeof made.day === "string" && (made.day > now || (made.day === now && made.of === of))) return;
  const t = say();
  const title = task && ([...task].length > 60 ? `${[...task].slice(0, 59).join("")}…` : task);
  const date = new Intl.DateTimeFormat(nt.context.language === "zh" ? "zh-CN" : "en-US", { month: "short", day: "numeric" }).format(new Date());
  const [before, main, after] = cardTime();
  const [go, label] = running() ? ["pause", t.pause] : ["start", going() ? t.resume : t.start];
  await nt.cards.set("today", {
    title: t.card,
    value: `${before}${main}${after}`,
    text: [date, t[timer.mode], title, rounds.length ? t.focused(t.span(ms), pomodoros) : t.none].filter(Boolean).join(" · "),
    html:
      `<div class="card"><div class="now"><div class="what"><b>${t[timer.mode]}</b>${title ? `<span>${escaped(title)}</span>` : ""}</div><div class="time${before && " after"}"><span>${main}</span><small>${(before || after).trim()}</small></div></div>` +
      `<div class="do"><span class="main" data-action="${go}">${label}</span>${ends ? `<span data-action="reset ${timer.id}">${timer.mode === "watch" ? t.cardEnd : t.skip}</span>` : ""}</div>` +
      `<small class="sum">${rounds.length ? `${t.cardToday(t.span(ms))}${pomodoros ? `<span>${t.cardCount(pomodoros)}</span>` : ""}` : t.none}</small></div>`,
  });
  await nt.storage.set(MADE, { day: now, of });
}

/** In the background: ends the time that ran out, sets this device's notification as the timer is on every device, and
 * brings the card up to date with what other devices did, and as the day turns. */
export async function keepUp() {
  await read();
  if (over()) return finish();
  await remind();
  await putCard();
}

/** How long until the background is to end the countdown running, in milliseconds: a little after its time, for a page that is
 * open, which looks each second, to have done so. */
export const endsIn = () => (state.timer.mode !== "watch" && running() ? left(state.timer) + 2000 : Infinity);

/** Does as the button of the card tapped says, `action`, by the timer as it is now: one that ran out meanwhile, the card
 * still showing it, ends first. */
export async function tapped(action: string) {
  const [what, id] = action.split(" ");
  await read();
  if (over()) return finish();
  if (what === "start" && !running()) await start();
  else if (what === "pause" && running()) await pause();
  else if (what === "reset" && state.timer.id === id) await reset();
  // Not as the card had it.
  else await putCard();
}

/** Writing too fast: what is left waits for the next round. */
export const later = (e: unknown) => {
  const { name, code } = e as { name?: string; code?: string };
  if (name !== "NtError" || code !== "too_fast") throw e;
};

const badge = (n: number): Badge => ({ text: `🍅 ${n}`, color: "neutral" });

/** Puts on each task how many focuses it has had where its badge says another number, in one write: as one
 * ends, and as a page opens, for those kept on another device meanwhile; not on `data`, which is only for
 * drawing. */
export async function showCounts() {
  const tasks = new Set((await nt.data()).tasks.map((t) => t.id));
  const shown = new Map((await nt.badges.list()).map(({ task, badge }) => [task, badge.text]));
  const counts = new Map<TaskId, number>();
  for (const { task } of state.done.values()) if (task && tasks.has(task)) counts.set(task, (counts.get(task) ?? 0) + 1);
  const changed = [...counts].filter(([task, n]) => shown.get(task) !== badge(n).text);
  if (changed.length) await nt.badges.set(Object.fromEntries(changed.map(([task, n]) => [task, badge(n)])));
}

/** What is kept under those of `keys` starting with `prefix`, as `of` reads it: what is `known` already as it was. */
async function kept<T>(keys: string[], prefix: string, known: Map<string, T>, of: (v: Json | undefined) => T | undefined) {
  const entries = await Promise.all(keys.filter((k) => k.startsWith(prefix)).map(async (k) => [k, known.get(k) ?? of(await nt.storage.get(k))] as const));
  return new Map(entries.filter((entry): entry is [string, T] => entry[1] !== undefined));
}

/** Reads what is kept: the settings, what was done and the timer, as on every device. */
async function read() {
  state.settings = settingsOf(await nt.storage.get("settings"));
  const keys = await nt.storage.keys();
  state.done = await kept(keys, "done:", state.done, doneOf);
  state.sessions = await kept(keys, "watch:", state.sessions, sessionOf);
  const timer = timerOf(await nt.storage.get("timer"));
  state.timer = timer.mode === "watch" && state.sessions.has(`watch:${timer.id}`) ? fresh("watch", timer.task) : timer;
  state.notes = await notesShown(keys);
}

/** Notes change after their rounds end: read each time, of `keys` those of the few rounds shown and the one going alone. */
function notesShown(keys: string[]) {
  const shown = new Set([state.timer.id, ...[...roundsToday(), ...roundsListed()].map((r) => r.id)].map((id) => `note:${id}`));
  return kept(keys.filter((k) => shown.has(k)), "note:", new Map(), noteOf);
}

/** Takes up what another device did, or what ended while no page was open. */
async function load() {
  changed = finishing;
  if (finishing) return;
  await read();
  if (over()) return finish();
  await remind();
  await draw();
}

/** Sets this device's notification at the end as what is kept is now, on the settings page as they change; on NextTodo from
 * 1.2, which lists what waits. The settings and what was done are read only for a timer counting down, whose end tells of
 * the break after a focus. */
export async function remindAsKept() {
  if (!nt.context.can.notify || !("list" in nt.notify)) return;
  state.timer = timerOf(await nt.storage.get("timer"));
  if (state.timer.mode !== "watch" && state.timer.endsAt !== null && state.timer.endsAt > Date.now()) {
    state.settings = settingsOf(await nt.storage.get("settings"));
    if (state.timer.mode === "focus") state.done = await kept(await nt.storage.keys(), "done:", state.done, doneOf);
  }
  await remind();
}

/** Draws again at midnight: today's count starts over with no data changing. */
let midnight = 0;
function drawAtMidnight() {
  const now = new Date();
  clearTimeout(midnight);
  midnight = setTimeout(() => void draw(), new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
}

/** Runs the timer in this frame: `redraw` draws it all, as the data or the language change; `tick` the
 * clock alone, each second it runs. Resolves once the data is first read. */
export function run(redraw: () => unknown, tick: () => void) {
  draw = async () => {
    await redraw();
    drawAtMidnight();
  };
  setInterval(() => {
    if (!running()) return;
    if (state.timer.mode !== "watch" && left(state.timer) === 0) void finish();
    else tick();
  }, 1000);
  nt.on("data", () => void load());
  nt.on("context", () => void draw());
  return load();
}
