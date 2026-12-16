// This device's notification at the end, as the timer is on every device: the pages and the panel keep it so while
// open; the background, which hears of no change, once a minute, a pause on another device say.
import { remindAsKept } from "./timer";

if (nt.context.can.notify) {
  void remindAsKept();
  setInterval(() => void remindAsKept(), 60_000);
}
