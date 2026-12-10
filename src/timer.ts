import type { Badge, Json, TaskId } from "@nexttodo/plugin";

export type Mode = "focus" | "short" | "long";
const MODES: Mode[] = ["focus", "short", "long"];

/** Minutes of each mode, and after how many focuses in a day the break is a long one: the user's, from the
 * settings page. */
export type Settings = Record<Mode, number> & { every: number };
export const LIMITS: Record<keyof Settings, { min: number; max: number; default: number }> = {
  focus: { min: 1, max: 180, default: 25 },
  short: { min: 1, max: 60, default: 5 },
  long: { min: 1, max: 60, default: 15 },
  every: { min: 2, max: 10, default: 4 },
};

/** The timer, kept in the plugin's data: it runs on, and shows the same on every device. Running, it ends at
 * `endsAt`; paused, `left` milliseconds are left; not started yet, `left` is null: the mode's whole length,
 * as set when it starts. Its `id` is made with it, for a focus that ends to be kept once, as `done:<id>`,
 * however many devices and pages see it end. */
export type Timer = { id: string; mode: Mode; task: TaskId | null; left: number | null; endsAt: number | null };

/** A focus that ran its time, on `task`, ended `at`, in milliseconds. */
type Done = { task: TaskId | null; at: number };

const TEXT = {
  zh: {
    focus: "专注",
    short: "短休息",
    long: "长休息",
    start: "开始",
    pause: "暂停",
    resume: "继续",
    reset: "重置",
    skip: "跳过",
    pick: "选择要专注的事项",
    change: "换一个事项",
    stop: "放弃正在进行的计时？",
    focusEnd: "专注结束",
    restBody: (n: number) => `休息 ${n} 分钟吧`,
    restEnd: "休息结束",
    restEndBody: "开始下一个番茄吧",
    today: (n: number) => `今天完成了 ${n} 个番茄`,
    minutes: "分钟",
    pomodoros: "个番茄",
    lengths: "时长",
    every: "长休息间隔",
    everySub: "每完成几个番茄长休息一次",
  },
  en: {
    focus: "Focus",
    short: "Short break",
    long: "Long break",
    start: "Start",
    pause: "Pause",
    resume: "Resume",
    reset: "Reset",
    skip: "Skip",
    pick: "Pick a task to focus on",
    change: "Change task",
    stop: "Stop the running timer?",
    focusEnd: "Focus done",
    restBody: (n: number) => (n === 1 ? "Take a 1-minute break" : `Take a ${n}-minute break`),
    restEnd: "Break over",
    restEndBody: "Start the next pomodoro",
    today: (n: number) => (n === 1 ? "1 pomodoro today" : `${n} pomodoros today`),
    minutes: "min",
    pomodoros: "pomodoros",
    lengths: "Lengths",
    every: "Long break every",
    everySub: "How many pomodoros before a long break",
  },
};
export const say = () => TEXT[nt.context.language];

export const fresh = (mode: Mode, task: TaskId | null): Timer => ({ id: crypto.randomUUID().slice(0, 8), mode, task, left: null, endsAt: null });

const isRecord = (v: Json | undefined): v is { [key: string]: Json } => typeof v === "object" && v !== null && !Array.isArray(v);

export function settingsOf(value: Json | undefined): Settings {
  const given = isRecord(value) ? value : {};
  const one = (key: keyof Settings) => {
    const { min, max, default: none } = LIMITS[key];
    const v = given[key];
    return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : none;
  };
  return { focus: one("focus"), short: one("short"), long: one("long"), every: one("every") };
}

function timerOf(value: Json | undefined): Timer {
  const ok =
    isRecord(value) &&
    typeof value.id === "string" &&
    MODES.some((m) => m === value.mode) &&
    (value.left === null || typeof value.left === "number") &&
    (value.endsAt === null || typeof value.endsAt === "number");
  return ok ? (value as Timer) : fresh("focus", null);
}

export const state = {
  settings: settingsOf(undefined),
  timer: fresh("focus", null),
  /** The focuses done, by their key; each written once and never changed, so read once. */
  done: new Map<string, Done>(),
};

/** The day of `time` on this device, `YYYY-MM-DD`. */
function dayOf(time: number) {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const length = (mode: Mode) => state.settings[mode] * 60_000;
export const running = () => state.timer.endsAt !== null;
/** Started and not over: running or paused. */
export const going = () => running() || state.timer.left !== null;
export const left = () => {
  const { endsAt, left, mode } = state.timer;
  return endsAt !== null ? Math.max(0, endsAt - Date.now()) : (left ?? length(mode));
};
export function clock() {
  const seconds = Math.ceil(left() / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
/** How many focuses were done on the day `time` is in. */
const doneOn = (time: number) => {
  const on = dayOf(time);
  return [...state.done.values()].filter((d) => dayOf(d.at) === on).length;
};
export const doneToday = () => doneOn(Date.now());
/** The break after the focus that is its day's `n`th. */
const restAfter = (n: number): Mode => (n % state.settings.every === 0 ? "long" : "short");

let draw: () => unknown = () => {};

/** What this device's notification was last set by: none yet in this frame. */
let reminded: string | undefined;

/** This device's notification at the end of the timer as it is now: one while it runs, none otherwise. Set
 * again whenever the timer changes, here or on another device, for a pause there to take back the one
 * here; and once as a frame opens. */
async function remind() {
  if (!nt.context.can.notify) return;
  const { mode, endsAt } = state.timer;
  const t = say();
  const [title, body] = mode === "focus" ? [t.focusEnd, t.restBody(state.settings[restAfter(doneOn(endsAt ?? Date.now()) + 1)])] : [t.restEnd, t.restEndBody];
  // Its time and what it says, which a break's length set meanwhile changes.
  const by = endsAt === null ? "" : `${endsAt} ${title} ${body}`;
  if (by === reminded) return;
  reminded = by;
  if (endsAt === null) return nt.notify.cancel("end");
  await nt.notify.schedule({ id: "end", at: endsAt, title, body });
}

async function save(next: Timer) {
  state.timer = next;
  await nt.storage.set("timer", next);
  await remind();
  await draw();
}

export const start = () => save({ ...state.timer, endsAt: Date.now() + left() });
export const pause = () => save({ ...state.timer, left: left(), endsAt: null });
/** A focus from the start; a break given up, for the next focus. */
export const reset = () => save(fresh("focus", state.timer.task));

/** Another mode, from the start, once the user agrees to give up the timer going. */
export async function switchTo(mode: Mode) {
  if (going() && !(await nt.ui.confirm(say().stop))) return void draw();
  await save(fresh(mode, state.timer.task));
}

export const focusOn = (task: TaskId) => save({ ...state.timer, task });

/** A focus on `task` running, as its menu item asks: going on with one paused on it, or, once the user agrees
 * to give up another timer going, a new one. */
export async function startOn(task: TaskId) {
  const same = state.timer.mode === "focus" && state.timer.task === task;
  if (same && running()) return;
  if (!same) {
    if (going() && !(await nt.ui.confirm(say().stop))) return;
    await save(fresh("focus", task));
  }
  await start();
}

let finishing = false;
/** Whether the data changed while a time was ending here, to be read again after. */
let changed = false;

/** Whether `now`, the timer as kept, is still the one that ran out here: not paused, put off or ended
 * elsewhere since. */
const ranOut = (now: Timer): now is Timer & { endsAt: number } => now.id === state.timer.id && now.endsAt !== null && now.endsAt <= Date.now();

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
    let next = fresh("focus", ended.task);
    if (ended.mode === "focus") {
      const key = `done:${ended.id}`;
      const record: Done = { task: ended.task, at: ended.endsAt };
      await nt.storage.set(key, record);
      state.done.set(key, record);
      const rest = restAfter(doneOn(record.at));
      // Seen ending only after its break would be over too, no page having been open: on to the next focus.
      if (Date.now() - record.at < length(rest)) next = fresh(rest, ended.task);
    }
    // Moved on meanwhile by another page here, its break started say, which this would undo.
    const now = timerOf(await nt.storage.get("timer"));
    if (!ranOut(now)) return await takeUp(now);
    await save(next);
    if (ended.mode === "focus") await showCounts();
    if (Date.now() - ended.endsAt < 60_000) await nt.ui.toast(ended.mode === "focus" ? say().focusEnd : say().restEnd);
  } finally {
    finishing = false;
    if (changed) void load();
  }
}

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

/** Takes up what another device did, or what ended while no page was open. */
async function load() {
  changed = finishing;
  if (finishing) return;
  state.settings = settingsOf(await nt.storage.get("settings"));
  const keys = (await nt.storage.keys()).filter((k) => k.startsWith("done:"));
  const read = await Promise.all(keys.map(async (k) => [k, state.done.get(k) ?? ((await nt.storage.get(k)) as Done | undefined)] as const));
  state.done = new Map(read.filter((entry): entry is [string, Done] => entry[1] !== undefined));
  state.timer = timerOf(await nt.storage.get("timer"));
  if (running() && left() === 0) return finish();
  await remind();
  await draw();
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
    if (left() === 0) void finish();
    else tick();
  }, 1000);
  nt.on("data", () => void load());
  nt.on("context", () => void draw());
  return load();
}
