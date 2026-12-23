// This device's notification at the end, as the timer is on every device: the pages and the panel keep it so while
// open; the background, which hears of no change, once a minute, a pause on another device say. And today's card.
import { keepCard, later, remindAsKept } from "./timer";

const tend = () => {
  if (nt.context.can.notify) void remindAsKept();
  void keepCard().catch(later);
};
tend();
setInterval(tend, 60_000);
