// Runs inside the Mac app: one wallpaper window per display. With ?still=1&scene=<id> it is instead a hidden window that
// draws one full-quality still of that animation for ~/Pictures/Livepane (sun scenes in the afternoon light, clear sky).
import { mountStage } from "./animations/stage.js";
import { sceneFor } from "./store.js";

const n = window.native;
const q = new URLSearchParams(location.search);
const displayId = q.get("display"), still = q.get("still") === "1", forced = q.get("scene");
let state = null, view = null, power = { paused: false, onBattery: false };
const viewOf = s => Object.assign({}, s, { scene: forced || sceneFor(s, displayId) },
  still ? { follow: false, held: 15 * 60, overcast: false, dragging: false } : {});
let stage = null;
const opts = {
  onPainted: () => n.painted(),
  debug: msg => n.debug(`${displayId} ${msg}`),
  startT: still ? 14 : undefined,   // the moment the picker tiles show too
  live: () => still ? { fps: 1, scale: 1, still: true }
    : { fps: Math.min(state ? state.fps : 20, power.onBattery ? 10 : 60),   // on battery, never more than the Light frame rate
        scale: state ? state.quality : 0.5, still: !!(state && state.pauseOnBattery && power.onBattery) },
};
const take = s => {
  state = s; view = viewOf(s);
  if (!stage) { stage = mountStage(document.body, () => view, opts); stage.pause(power.paused); }
  stage.kick();
};
n.getState().then(take);
n.onState(take);
n.onPower(p => { power = typeof p === "object" ? p : { paused: !!p, onBattery: false }; if (stage) { stage.pause(power.paused); stage.kick(); } });
