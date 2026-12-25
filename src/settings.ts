// The lengths of a focus and its breaks, how often the break is a long one, whether the next starts as one ends, and whether
// the window comes to the front then.
import "./settings.css";
import { type FocusMode, LIMITS, type Lengths, remindAsKept, say, settingsOf } from "./timer";

let settings = settingsOf(undefined);
const steppers = new Map<keyof Lengths, HTMLElement & { value: number }>();
/** How much a step is: five minutes for a focus or a long break. */
const STEPS: Record<keyof Lengths, number> = { focus: 5, short: 1, long: 5, every: 1 };
type Toggle = "auto" | "window";
const toggle = (key: Toggle) => {
  const t = document.createElement("nt-switch") as HTMLElement & { checked: boolean };
  t.slot = "end";
  t.addEventListener("change", async () => {
    settings = { ...settings, [key]: t.checked };
    await nt.storage.set("settings", settings);
    await remindAsKept();
  });
  return t;
};
const toggles = { auto: toggle("auto"), window: toggle("window") };

function toggleRow(key: Toggle, label: string, sub: string) {
  const r = document.createElement("nt-row");
  const s = document.createElement("span");
  s.slot = "sub";
  s.textContent = sub;
  toggles[key].setAttribute("aria-label", label);
  r.append(label, s, toggles[key]);
  return r;
}

function row(key: keyof Lengths, label: string, unit: string, sub?: string) {
  const { min, max } = LIMITS[key];
  const r = document.createElement("nt-row");
  r.append(label);
  if (sub) {
    const s = document.createElement("span");
    s.slot = "sub";
    s.textContent = sub;
    r.append(s);
  }
  const end = document.createElement("label");
  end.slot = "end";
  const stepper = document.createElement("nt-stepper") as HTMLElement & { value: number };
  for (const [name, value] of Object.entries({ min, max, step: STEPS[key], value: settings[key], "aria-label": label })) stepper.setAttribute(name, String(value));
  steppers.set(key, stepper);
  stepper.addEventListener("change", async () => {
    settings = { ...settings, [key]: stepper.value };
    await nt.storage.set("settings", settings);
    // What the end of a focus running says of the break after it.
    await remindAsKept();
  });
  end.append(stepper, unit);
  r.append(end);
  return r;
}

function draw() {
  const t = say();
  document.querySelector("#lengths")!.textContent = t.lengths;
  const modes: FocusMode[] = ["focus", "short", "long"];
  document.querySelector("#minutes")!.replaceChildren(...modes.map((m) => row(m, t[m], t.minutes)));
  document.querySelector("#every")!.replaceChildren(row("every", t.every, t.pomodoros, t.everySub));
  document.querySelector("#auto")!.replaceChildren(toggleRow("auto", t.auto, t.autoSub));
  document.querySelector("#shown")!.textContent = t.shown;
  // Only where the window can come to the front: on the apps for Mac and Windows.
  const [ends, group] = ["#ends", "#window"].map((id) => document.querySelector<HTMLElement>(id)!);
  ends.hidden = group.hidden = !nt.context.can.notifyWindow;
  ends.textContent = t.ends;
  group.replaceChildren(toggleRow("window", t.window, t.windowSub));
}

/** The values as kept; one being typed keeps what is typed till it is left (<nt-stepper>). */
async function load() {
  settings = settingsOf(await nt.storage.get("settings"));
  for (const [key, stepper] of steppers) stepper.value = settings[key];
  for (const key of ["auto", "window"] as const) toggles[key].checked = settings[key];
}

nt.on("data", () => void load());
nt.on("context", draw);
draw();
void load();
