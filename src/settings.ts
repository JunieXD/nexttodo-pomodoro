// The lengths of a focus and its breaks, and how often the break is a long one.
import "./settings.css";
import { LIMITS, type Mode, type Settings, say, settingsOf } from "./timer";

let settings = settingsOf(undefined);
const inputs = new Map<keyof Settings, HTMLInputElement>();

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
  const input = Object.assign(document.createElement("input"), { type: "number", min: String(min), max: String(max), step: "1", value: String(settings[key]) });
  inputs.set(key, input);
  input.inputMode = "numeric";
  input.setAttribute("aria-label", label);
  // Left without a change, as kept now: another device may have set it meanwhile.
  input.addEventListener("blur", () => (input.value = String(settings[key])));
  input.addEventListener("change", async () => {
    const n = Math.round(Number(input.value));
    const value = input.value && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : settings[key];
    input.value = String(value);
    if (value === settings[key]) return;
    settings = { ...settings, [key]: value };
    await nt.storage.set("settings", settings);
  });
  end.append(input, unit);
  r.append(end);
  return r;
}

function draw() {
  const t = say();
  document.querySelector("#lengths")!.textContent = t.lengths;
  const modes: Mode[] = ["focus", "short", "long"];
  document.querySelector("#minutes")!.replaceChildren(...modes.map((m) => row(m, t[m], t.minutes)));
  document.querySelector("#every")!.replaceChildren(row("every", t.every, t.pomodoros, t.everySub));
}

/** The values as kept, but the one being typed, which would be taken away. */
async function load() {
  settings = settingsOf(await nt.storage.get("settings"));
  for (const [key, input] of inputs) if (input !== document.activeElement) input.value = String(settings[key]);
}

nt.on("data", () => void load());
nt.on("context", draw);
draw();
void load();
