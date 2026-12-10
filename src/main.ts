import type { Json, TaskId } from "@nexttodo/plugin";
import "./style.css";

const MINUTES = { focus: 25, rest: 5 };
type Mode = keyof typeof MINUTES;

/** The timer, kept in the plugin's data: it runs on, and shows the same on every device. Running, it
 * ends at `endsAt`; paused, `left` milliseconds are left. */
type Timer = { mode: Mode; task: TaskId | null; left: number; endsAt: number | null };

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

const fresh = (mode: Mode, task: TaskId | null): Timer => ({ mode, task, left: MINUTES[mode] * 60_000, endsAt: null });
let timer = fresh("focus", null);

function timerOf(value: Json | undefined): Timer {
  const ok = value && typeof value === "object" && !Array.isArray(value) && (value.mode === "focus" || value.mode === "rest");
  return ok ? (value as Timer) : fresh("focus", null);
}

const counts = (value: Json | undefined): Record<string, number> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, number>) : {};

/** Today on this device, `YYYY-MM-DD`. */
function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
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

/** Ends the time that ran out; a focus is one more pomodoro, counted once though every open device sees
 * it end: by the one that puts the next timer in first. */
async function finish() {
  if (finishing) return;
  finishing = true;
  try {
    const ended = timer;
    const now = timerOf(await nt.storage.get("timer"));
    if (now.endsAt !== ended.endsAt) {
      timer = now;
      return await draw();
    }
    await save(fresh(ended.mode === "focus" ? "rest" : "focus", ended.task));
    if (ended.mode === "focus") {
      await count(ended.task);
      await draw();
    }
    await nt.ui.toast(ended.mode === "focus" ? say().focusEnd : say().restEnd);
  } finally {
    finishing = false;
  }
}

/** One more pomodoro today, and on `task`, whose badge shows how many it has had. */
async function count(task: TaskId | null) {
  const days = counts(await nt.storage.get("days"));
  days[today()] = (days[today()] ?? 0) + 1;
  await nt.storage.set("days", days);
  const { tasks } = await nt.data();
  if (!task || !tasks.some((t) => t.id === task)) return;
  const done = counts(await nt.storage.get("tasks"));
  done[task] = (done[task] ?? 0) + 1;
  await nt.storage.set("tasks", done);
  await nt.badges.set(task, { text: `🍅 ${done[task]}`, color: "neutral" });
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
  todayLine.textContent = t.today(counts(await nt.storage.get("days"))[today()] ?? 0);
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
void load();
