// The timer while no page of it is open: ends the time that ran out, keeps this device's notification at the end as the
// timer is on every device, and keeps the card, once a minute, as the background hears of no change, and as a time ends. And
// the card's buttons, in phones' widgets and the computer's panel.
import { endsIn, keepUp, later, tapped } from "./timer";

let last: Promise<unknown> = Promise.resolve();

/** One after another, each by the timer as the one before left it. Writing too fast, what is left waits for the next round. */
function inTurn(f: () => Promise<void>) {
  const done = last.then(f).catch(later);
  last = done.catch(() => undefined);
  return done;
}

let next: ReturnType<typeof setTimeout> | undefined;

async function tend() {
  clearTimeout(next);
  try {
    await inTurn(keepUp);
  } finally {
    next = setTimeout(() => void tend(), Math.min(60_000, endsIn()));
  }
}

void tend();
nt.on("card.action", ({ action }) => inTurn(() => tapped(action)));
nt.on("card.refresh", tend);
