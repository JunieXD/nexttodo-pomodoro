// At the top of 接下来: the timer while it is going, nothing otherwise.
import "./panel.css";
import type { TaskId } from "@nexttodo/plugin";
import { clock, going, pause, reset, run, running, say, start, state } from "./timer";

const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const now = $("#now");
const mode = $("#mode");
const clockText = $("#clock");
const task = $("#task");
const toggle = $("#toggle");
const end = $("#end");

/** The task the timer is on, while it is there to open: one deleted meanwhile can't be. */
let opens: TaskId | null = null;

const tick = () => void (clockText.textContent = clock());

async function draw() {
  now.hidden = !going();
  if (now.hidden) return;
  const t = say();
  const { timer } = state;
  mode.textContent = t[timer.mode];
  tick();
  toggle.textContent = running() ? t.pause : t.resume;
  end.hidden = timer.mode !== "watch";
  end.textContent = t.end;
  const { tasks } = await nt.data();
  const on = tasks.find((t) => t.id === timer.task);
  opens = on?.id ?? null;
  task.textContent = on?.title ?? "";
  task.toggleAttribute("data-opens", !!on);
}

toggle.addEventListener("click", () => void (running() ? pause() : start()));
end.addEventListener("click", () => void reset());
task.addEventListener("click", () => void (opens && nt.ui.open(opens)));

void run(draw, tick);
