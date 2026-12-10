import type { Json, TaskId } from "@nexttodo/plugin";
import "./style.css";

const MINUTES = { focus: 25, rest: 5 };
type Mode = keyof typeof MINUTES;

/** The timer, kept in the plugin's data: it runs on, and shows the same on every device. Running, it
 * ends at `endsAt`; paused, `left` milliseconds are left. Its `id` is made with it, for a focus that ends to
 * be kept once, as `done:<id>`, however many devices and pages see it end. */
type Timer = { id: string; mode: Mode; task: TaskId | null; left: number; endsAt: number | null };

/** A focus that ran its time, on `task`, ended `at`, in milliseconds. */
type Done = { task: TaskId | null; at: number };

const TEXT = {
  zh: {
    focus: "专注",
    rest: "休息",
    start: "开始",
    pause: "暂停",
    resume: "继续",
    reset: "重置",
    pick: "选择要专注的事项",
    change: "换一个事项",
    stop: "放弃正在进行的计时？",
    focusEnd: "专注结束",
    focusEndBody: "休息 5 分钟吧",
    restEnd: "休息结束",
    restEndBody: "开始下一个番茄吧",
    today: (n: number) => `今天完成了 ${n} 个番茄`,
  },
  en: {
    focus: "Focus",
    rest: "Break",
    start: "Start",
    pause: "Pause",
    resume: "Resume",
    reset: "Reset",
    pick: "Pick a task to focus on",
    change: "Change task",
    stop: "Stop the running timer?",
    focusEnd: "Focus done",
    focusEndBody: "Take a 5-minute break",
    restEnd: "Break over",
    restEndBody: "Start the next pomodoro",
    today: (n: number) => (n === 1 ? "1 pomodoro today" : `${n} pomodoros today`),
  },
};
const say = () => TEXT[nt.context.language];

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const mode = $<HTMLElement & { value: string }>("#mode");
const clock = $("#clock");
const startButton = $("#start");
const resetButton = $("#reset");
const taskArea = $("#task");
const todayLine = $("#today");

const fresh = (mode: Mode, task: TaskId | null): Timer => ({
  id: crypto.randomUUID().slice(0, 8),
  mode,
  task,
  left: MINUTES[mode] * 60_000,
  endsAt: null,
});
let timer = fresh("focus", null);
/** The focuses done, by their key; each written once and never changed, so read once. */
let done = new Map<string, Done>();

function timerOf(value: Json | undefined): Timer {
  const ok = value && typeof value === "object" && !Array.isArray(value) && typeof value.id === "string" && (value.mode === "focus" || value.mode === "rest");
  return ok ? (value as Timer) : fresh("focus", null);
}

/** The day of `time` on this device, `YYYY-MM-DD`. */
function dayOf(time: number) {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const left = () => (timer.endsAt === null ? timer.left : Math.max(0, timer.endsAt - Date.now()));

async function save(next: Timer) {
  timer = next;
  await nt.storage.set("timer", timer);
  await draw();
}

async function start() {
  const endsAt = Date.now() + timer.left;
  await save({ ...timer, endsAt });
  if (nt.context.can.notify) {
    const t = say();
    const [title, body] = timer.mode === "focus" ? [t.focusEnd, t.focusEndBody] : [t.restEnd, t.restEndBody];
    await nt.notify.schedule({ id: "end", at: endsAt, title, body });
  }
}

async function stop(next: Timer) {
  await save(next);
  if (nt.context.can.notify) await nt.notify.cancel("end");
}

let finishing = false;

/** Ends the time that ran out, unless another device has gone on since; a focus is kept as done under its
 * timer's id: written again by another device or page, or after a page closed halfway, it is the same key
 * with the same value. */
async function finish() {
  if (finishing) return;
  finishing = true;
  try {
    const ended = timerOf(await nt.storage.get("timer"));
    // Gone on, paused or put off elsewhere since: as it is there.
    if (ended.id !== timer.id || ended.endsAt === null || ended.endsAt > Date.now()) {
      timer = ended;
      return await draw();
    }
    if (ended.mode === "focus") {
      const key = `done:${ended.id}`;
      const record: Done = { task: ended.task, at: ended.endsAt };
      await nt.storage.set(key, record);
      done.set(key, record);
      await showCounts();
    }
    await save(fresh(ended.mode === "focus" ? "rest" : "focus", ended.task));
    await nt.ui.toast(ended.mode === "focus" ? say().focusEnd : say().restEnd);
  } finally {
    finishing = false;
  }
}

/** Puts on each task how many focuses it has had where its badge says another number: as one ends, and as
 * the page opens, for those kept on another device meanwhile; not on `data`, which is only for drawing. */
async function showCounts() {
  const { tasks } = await nt.data();
  const shown = new Map((await nt.badges.list()).map(({ task, badge }) => [task, badge.text]));
  const counts = new Map<TaskId, number>();
  for (const { task } of done.values()) if (task) counts.set(task, (counts.get(task) ?? 0) + 1);
  for (const [task, n] of counts) {
    const text = `🍅 ${n}`;
    if (shown.get(task) !== text && tasks.some((t) => t.id === task)) await nt.badges.set(task, { text, color: "neutral" });
  }
}

/** Draws again at midnight: today's count starts over with no data changing. */
let midnight = 0;
function drawAtMidnight() {
  const now = new Date();
  clearTimeout(midnight);
  midnight = setTimeout(() => void draw(), new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
}

function drawClock() {
  const seconds = Math.ceil(left() / 1000);
  clock.textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

async function draw() {
  const t = say();
  mode.value = timer.mode;
  for (const option of mode.querySelectorAll("option")) option.textContent = t[option.value as Mode];
  drawClock();
  const running = timer.endsAt !== null;
  startButton.textContent = running ? t.pause : timer.left < MINUTES[timer.mode] * 60_000 ? t.resume : t.start;
  resetButton.textContent = t.reset;
  resetButton.toggleAttribute("disabled", !running && timer.left === MINUTES[timer.mode] * 60_000);

  const { tasks } = await nt.data();
  if (timer.task && tasks.some((task) => task.id === timer.task)) {
    const row = document.createElement("nt-task");
    row.setAttribute("task", timer.task);
    const change = document.createElement("nt-button");
    change.setAttribute("variant", "text");
    change.textContent = t.change;
    change.addEventListener("click", () => void pick());
    taskArea.replaceChildren(row, change);
  } else {
    const row = document.createElement("nt-row");
    row.setAttribute("clickable", "");
    row.setAttribute("chevron", "");
    row.textContent = t.pick;
    row.addEventListener("click", () => void pick());
    taskArea.replaceChildren(row);
  }
  const today = dayOf(Date.now());
  todayLine.textContent = t.today([...done.values()].filter((d) => dayOf(d.at) === today).length);
  drawAtMidnight();
}

async function pick() {
  const task = await nt.ui.pickTask();
  if (task) await save({ ...timer, task });
}

startButton.addEventListener("click", () => void (timer.endsAt === null ? start() : stop({ ...timer, left: left(), endsAt: null })));
resetButton.addEventListener("click", () => void stop(fresh(timer.mode, timer.task)));
mode.addEventListener("change", async () => {
  const next = mode.value as Mode;
  if (timer.endsAt !== null && !(await nt.ui.confirm(say().stop))) return void draw();
  await stop(fresh(next, timer.task));
});

/** Takes up what another device did, or what ended while no page was open. */
async function load() {
  if (finishing) return;
  const keys = (await nt.storage.keys()).filter((k) => k.startsWith("done:"));
  const read = await Promise.all(keys.map(async (k) => [k, done.get(k) ?? ((await nt.storage.get(k)) as Done | undefined)] as const));
  done = new Map(read.filter((entry): entry is [string, Done] => entry[1] !== undefined));
  timer = timerOf(await nt.storage.get("timer"));
  if (timer.endsAt !== null && left() === 0) await finish();
  else await draw();
}

setInterval(() => {
  if (timer.endsAt === null) return;
  if (left() === 0) void finish();
  else drawClock();
}, 1000);
nt.on("data", () => void load());
nt.on("context", () => void draw());
void load().then(showCounts);
