// The lengths of a focus and its breaks, and how often the break is a long one.
import "./settings.css";
import { type FocusMode, LIMITS, type Settings, say, settingsOf } from "./timer";

let settings = settingsOf(undefined);
const steppers = new Map<keyof Settings, HTMLElement & { value: number }>();
/** How much a step is: five minutes for a focus or a long break. */
const STEPS: Record<keyof Settings, number> = { focus: 5, short: 1, long: 5, every: 1 };

function row(key: keyof Settings, label: string, unit: string, sub?: string) {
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
}

/** The values as kept; one being typed keeps what is typed till it is left (<nt-stepper>). */
async function load() {
  settings = settingsOf(await nt.storage.get("settings"));
  for (const [key, stepper] of steppers) stepper.value = settings[key];
}

nt.on("data", () => void load());
nt.on("context", draw);
draw();
void load();
