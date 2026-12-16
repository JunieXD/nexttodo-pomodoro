// The lengths of a focus and its breaks, how often the break is a long one, and whether the window comes to the front
// as one ends.
import "./settings.css";
import { type FocusMode, LIMITS, type Lengths, remindAsKept, say, settingsOf } from "./timer";

let settings = settingsOf(undefined);
const steppers = new Map<keyof Lengths, HTMLElement & { value: number }>();
/** How much a step is: five minutes for a focus or a long break. */
const STEPS: Record<keyof Lengths, number> = { focus: 5, short: 1, long: 5, every: 1 };
const toggle = document.createElement("nt-switch") as HTMLElement & { checked: boolean };
toggle.slot = "end";
toggle.addEventListener("change", async () => {
  settings = { ...settings, window: toggle.checked };
  await nt.storage.set("settings", settings);
  await remindAsKept();
});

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
  // Only where the window can come to the front: on the apps for Mac and Windows.
  const [ends, group] = ["#ends", "#window"].map((id) => document.querySelector<HTMLElement>(id)!);
  ends.hidden = group.hidden = !nt.context.can.notifyWindow;
  ends.textContent = t.ends;
  const r = document.createElement("nt-row");
  const sub = document.createElement("span");
  sub.slot = "sub";
  sub.textContent = t.windowSub;
  toggle.setAttribute("aria-label", t.window);
  r.append(t.window, sub, toggle);
  group.replaceChildren(r);
}

/** The values as kept; one being typed keeps what is typed till it is left (<nt-stepper>). */
async function load() {
  settings = settingsOf(await nt.storage.get("settings"));
  for (const [key, stepper] of steppers) stepper.value = settings[key];
  toggle.checked = settings.window;
}

nt.on("data", () => void load());
nt.on("context", draw);
draw();
void load();
