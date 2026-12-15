// The site's GoatCounter code. Nothing is sent while it's empty.
const SITE: string = "brantonling";

type Hit = { path: string; title?: string; event?: boolean };
declare global {
  interface Window {
    goatcounter?: { no_onload?: boolean; count?: (hit: Hit) => void };
  }
}

const waiting: Hit[] = [];
const sent = new Set<string>();

function send(hit: Hit) {
  if (!SITE) return;
  if (window.goatcounter?.count) window.goatcounter.count(hit);
  else waiting.push(hit);
}

export const tracking = SITE !== "";

export function startTracking() {
  if (!SITE) return;
  window.goatcounter = { no_onload: true };
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://gc.zgo.at/count.js";
  script.dataset.goatcounter = `https://${SITE}.goatcounter.com/count`;
  script.onload = () => waiting.splice(0).forEach(send);
  document.head.append(script);
}

// Only the page's name is sent, since the rest of a link can hold someone's code.
export const trackPage = (route: string) => send({ path: `/${route}`, title: route || "home" });

export const track = (name: string) => send({ path: name, title: name, event: true });

export function trackOnce(name: string) {
  if (sent.has(name)) return;
  sent.add(name);
  track(name);
}

// The low end of a run's size: 1, 10, 100 and so on.
export const atLeast = (moves: number) => 10 ** Math.floor(Math.log10(Math.max(moves, 1)));
