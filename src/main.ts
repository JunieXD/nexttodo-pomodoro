// The timer's page, and the dialog of a task's "focus on this", which starts a focus on it.
import "./style.css";
import type { TaskId } from "@nexttodo/plugin";
import { clock, dayListed, daysBeside, focusOn, going, keepNote, listDay, type Mode, noteOn, noteRound, pause, reset, type Round, roundsListed, run, running, say, showCounts, start, startOn, state, switchTo, timeOf, write } from "./timer";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const mode = $<HTMLElement & { value: string }>("#mode");
const clockLine = $("#clock");
const startButton = $("#start");
const resetButton = $("#reset");
const taskArea = $("#task");
const noteBox = $<HTMLInputElement>("#note");
const dayLine = $("#day");
const totalLine = $("#total");
const earlierButton = $("#earlier");
const laterButton = $("#later");
const roundsArea = $("#rounds");

/** The clock smaller where the system's text is so large that it wouldn't fit. */
function fit() {
  clockLine.style.zoom = "";
  clockLine.style.zoom = String(Math.min(1, taskArea.offsetWidth / clockLine.offsetWidth));
}
new ResizeObserver(fit).observe(taskArea);

function tick() {
  const { length } = clockLine.textContent!;
  clockLine.textContent = clock();
  if (clockLine.textContent.length !== length) fit();
}

/** Keeps what `input` says as the note on the round `round` gives, on Enter or as it is left; written in from the note
 * as kept, which the other box of the same round may have changed just before. */
function keeps(input: HTMLInputElement, round: () => string) {
  input.addEventListener("focus", () => {
    const note = noteOn(round());
    if (input.value !== note) input.value = note;
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing) input.blur();
  });
  input.addEventListener("change", () => void keepNote(round(), input.value));
}

function roundRow(round: Round) {
  const t = say();
  const row = document.createElement("nt-row");
  const note = document.createElement("input");
  note.className = "round-note";
  note.maxLength = 100;
  note.placeholder = t.note;
  note.value = noteOn(round.id);
  keeps(note, () => round.id);
  const when = document.createElement("span");
  when.slot = "sub";
  when.textContent = `${timeOf(round.at)} · ${round.watch ? t.watched(t.span(round.ms)) : t.span(round.ms)}`;
  row.append(note, when);
  // From where the press starts, past the note left drawing the card again under it.
  row.addEventListener("mousedown", (e) => {
    if (e.target === note) return;
    e.preventDefault();
    note.focus();
  });
  return row;
}

const spent = (rounds: Round[]) => rounds.reduce((sum, r) => sum + r.ms, 0);

/** The task and language the task area was drawn for: drawn again only as they change, for a press on it to
 * outlast a draw meanwhile. */
let drawnTask = "";

/** How long the focus of the day listed was in all, and each task's rounds, the latest first: left as it is while a note in
 * it is being written. */
function drawDay(titles: Map<TaskId, string>) {
  if (roundsArea.contains(document.activeElement)) return;
  const t = say();
  const rounds = roundsListed();
  const { earlier, later } = daysBeside();
  dayLine.textContent = dayListed();
  totalLine.textContent = rounds.length ? t.spent(t.span(spent(rounds)), rounds.filter((r) => !r.watch).length) : t.nothing;
  // Read out only: the button hands an aria-label on from NextTodo 1.9 alone.
  write(earlierButton.querySelector(".unseen")!, t.earlier);
  write(laterButton.querySelector(".unseen")!, t.later);
  earlierButton.toggleAttribute("disabled", !earlier);
  laterButton.toggleAttribute("disabled", !later);
  // Nowhere to go as there is only today.
  earlierButton.hidden = laterButton.hidden = !earlier && !later;
  const byTask = new Map<TaskId | null, Round[]>();
  for (const r of rounds) byTask.set(r.task, [...(byTask.get(r.task) ?? []), r]);
  roundsArea.replaceChildren(
    ...[...byTask].flatMap(([task, of]) => {
      const label = document.createElement("p");
      label.className = "label";
      label.textContent = `${task === null ? t.noTask : (titles.get(task) ?? t.deleted)} · ${t.span(spent(of))}`;
      const rows = document.createElement("div");
      rows.append(...of.map(roundRow));
      return [label, rows];
    }),
  );
}

async function draw() {
  const t = say();
  const { timer } = state;
  mode.value = timer.mode;
  for (const option of mode.querySelectorAll("option")) write(option, t[option.value as Mode]);
  tick();
  write(startButton, running() ? t.pause : going() ? t.resume : t.start);
  const watch = timer.mode === "watch";
  write(resetButton, watch ? t.end : timer.mode === "focus" ? t.reset : t.skip);
  resetButton.toggleAttribute("disabled", (watch || timer.mode === "focus") && !going());

  const { tasks } = await nt.data();
  const on = timer.task && tasks.some((task) => task.id === timer.task) ? timer.task : null;
  if (`${on} ${nt.context.language}` !== drawnTask) {
    drawnTask = `${on} ${nt.context.language}`;
    if (on) {
      const row = document.createElement("nt-task");
      row.setAttribute("task", on);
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
  }
  // Being written in, the box stays on its round, the focus that just ended say.
  if (document.activeElement !== noteBox) {
    const round = noteRound();
    noteBox.hidden = round === null;
    noteBox.dataset.round = round ?? "";
    noteBox.value = round === null ? "" : noteOn(round);
    noteBox.placeholder = watch || timer.mode === "focus" ? t.noteNow : t.noteDone;
  }
  drawDay(new Map(tasks.map((task) => [task.id, task.title])));
}

async function pick() {
  const task = await nt.ui.pickTask();
  if (task) await focusOn(task);
}

startButton.addEventListener("click", () => void (running() ? pause() : start()));
resetButton.addEventListener("click", () => void reset());
mode.addEventListener("change", () => void switchTo(mode.value as Mode));
earlierButton.addEventListener("click", () => void listDay(daysBeside().earlier!));
laterButton.addEventListener("click", () => void listDay(daysBeside().later!));
keeps(noteBox, () => noteBox.dataset.round!);
// What changed while a note was being written, drawn once it is left.
noteBox.addEventListener("blur", () => void draw());
roundsArea.addEventListener("focusout", () => void draw());

const { task } = nt.context;
void run(draw, tick).then(() => (nt.context.place === "menu" && task ? startOn(task) : showCounts()));
