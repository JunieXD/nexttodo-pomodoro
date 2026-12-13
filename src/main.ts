// The timer's page, and the dialog of a task's "focus on this", which starts a focus on it.
import "./style.css";
import { clock, doneToday, focusOn, going, type Mode, pause, reset, run, running, say, sessionsToday, showCounts, start, startOn, state, switchTo, watchedToday } from "./timer";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const mode = $<HTMLElement & { value: string }>("#mode");
const clockLine = $("#clock");
const startButton = $("#start");
const resetButton = $("#reset");
const taskArea = $("#task");
const todayLine = $("#today");

const tick = () => void (clockLine.textContent = clock());

async function draw() {
  const t = say();
  const { timer } = state;
  mode.value = timer.mode;
  for (const option of mode.querySelectorAll("option")) option.textContent = t[option.value as Mode];
  tick();
  startButton.textContent = running() ? t.pause : going() ? t.resume : t.start;
  const watch = timer.mode === "watch";
  resetButton.textContent = watch ? t.end : timer.mode === "focus" ? t.reset : t.skip;
  resetButton.toggleAttribute("disabled", (watch || timer.mode === "focus") && !going());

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
  todayLine.textContent = watch ? `${t.counted(t.span(watchedToday()))} · ${t.countedSub(sessionsToday().length)}` : t.today(doneToday());
}

async function pick() {
  const task = await nt.ui.pickTask();
  if (task) await focusOn(task);
}

startButton.addEventListener("click", () => void (running() ? pause() : start()));
resetButton.addEventListener("click", () => void reset());
mode.addEventListener("change", () => void switchTo(mode.value as Mode));

const { task } = nt.context;
void run(draw, tick).then(() => (nt.context.place === "menu" && task ? startOn(task) : showCounts()));
