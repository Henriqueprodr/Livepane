// Livepane's state and its rules, shared by the Mac app's main process, its windows and the in-browser preview.
// Following the sun, the wall shows "now". Dragging the day slider holds the wall at the dragged minute, and it stays there
// (also across relaunches) until Reset or Follow the sun brings it back to the current time.

import { dateAtMinute } from "./sun.js";

export const TUNING_DEFAULTS = { brightness: 1, warmth: 0, softness: 1, wallColor: null, grain: 1, speed: 1 };

export const DEFAULTS = {
  scene: "blinds",
  follow: true,
  held: null,        // minute of the day shown while not following
  userOff: false,    // kept for older settings files
  dragging: false,
  overcast: false,
  place: null,       // { name, country, lat, lon }
  autoPlace: true,   // place came from the clock / location, not picked
  launchAtLogin: false,
  saver: false,      // screen saver installed
  // settings window
  syncDesktop: true,         // keep the Mac's own desktop picture on a still of what is playing
  inWallpaper: true,         // a still of every animation in ~/Pictures/Livepane, shown as its own section in Wallpaper settings
  clock24: true,
  pauseOnBattery: false,
  fps: 20,
  quality: 0.5,
  tuning: { ...TUNING_DEFAULTS },
  perDisplay: {},            // display id -> animation id (missing: same as main)
  animOptions: {},           // animation id -> its own settings (see animations/catalog.js)
  weather: { auto: false, threshold: 75, cloud: null, at: null, error: null },
  rotation: { mode: "off", scenes: [], shuffle: false, at: 0 },
};

const clampMin = m => Math.min(1439.99, Math.max(0, m));

export class Store {
  // opts.autoResume (ms): the browser preview behaves like the original's page and goes back to the sun after a slider hold
  constructor(initial = {}, onChange = () => {}, opts = {}) {
    const i = initial || {};
    this.state = Object.assign({}, DEFAULTS, i, {
      held: i.follow === false && i.held != null ? i.held : null,
      follow: !(i.follow === false && i.held != null),
      dragging: false,
      tuning: Object.assign({}, TUNING_DEFAULTS, i.tuning || {}),
      perDisplay: Object.assign({}, i.perDisplay || {}),
      animOptions: Object.assign({}, i.animOptions || {}),
      weather: Object.assign({}, DEFAULTS.weather, i.weather || {}),
      rotation: Object.assign({}, DEFAULTS.rotation, i.rotation || {}),
    });
    this.onChange = onChange;
    this.opts = opts;
    this.timer = null;
  }
  emit() { this.onChange(this.state); }
  set(patch) { Object.assign(this.state, patch); this.emit(); }

  /** Commands from the panel and the settings window. nowMinute is the clock's minute of the day. */
  command(cmd, nowMinute) {
    const s = this.state;
    switch (cmd.type) {
      case "scene": this.set({ scene: cmd.id }); break;
      case "overcast": this.set({ overcast: cmd.on === undefined ? !s.overcast : !!cmd.on }); break;
      case "place": this.set({ place: cmd.place, autoPlace: !!cmd.auto }); break;
      case "follow": {
        clearTimeout(this.timer);
        if (s.follow) this.set({ follow: false, userOff: true, held: clampMin(nowMinute ?? 720) });
        else this.set({ follow: true, userOff: false, held: null });
        break;
      }
      case "hold":     // slider pressed, moved or set by hand: the wall stays at that minute
        clearTimeout(this.timer);
        this.set({ follow: false, userOff: this.opts.autoResume ? s.userOff : true, held: clampMin(cmd.minute), dragging: !!cmd.dragging });
        break;
      case "release": {
        clearTimeout(this.timer);
        this.set({ dragging: false });
        if (this.opts.autoResume && !s.userOff) this.timer = setTimeout(() => { if (!this.state.dragging && !this.state.userOff) this.command({ type: "reset" }); }, this.opts.autoResume);
        break;
      }
      case "reset": clearTimeout(this.timer); this.set({ follow: true, userOff: false, held: null, dragging: false }); break;
      case "launchAtLogin": this.set({ launchAtLogin: !!cmd.on }); break;
      case "saver": this.set({ saver: cmd.on === undefined ? !s.saver : !!cmd.on }); break;
      case "set": {     // plain settings: { type: "set", key, value }
        if (["inWallpaper", "syncDesktop", "clock24", "pauseOnBattery", "fps", "quality"].includes(cmd.key)) this.set({ [cmd.key]: cmd.value });
        break;
      }
      case "tuning": this.set({ tuning: cmd.reset ? { ...TUNING_DEFAULTS } : Object.assign({}, s.tuning, cmd.patch) }); break;
      case "display": {
        const pd = Object.assign({}, s.perDisplay);
        if (cmd.scene) pd[cmd.id] = cmd.scene; else delete pd[cmd.id];
        this.set({ perDisplay: pd });
        break;
      }
      case "weather": this.set({ weather: Object.assign({}, s.weather, cmd.patch) }); break;
      case "animOption": {   // { type: "animOption", id, patch }
        const all = Object.assign({}, s.animOptions);
        all[cmd.id] = Object.assign({}, all[cmd.id], cmd.patch);
        this.set({ animOptions: all });
        break;
      }
      case "rotation": this.set({ rotation: Object.assign({}, s.rotation, cmd.patch) }); break;
    }
  }

  /** What gets saved between launches. */
  persistable() {
    const s = this.state;
    const out = {};
    for (const k of Object.keys(DEFAULTS)) if (k !== "dragging") out[k] = s[k];
    out.held = s.follow ? null : s.held;
    return out;
  }
}

/** The animation a display shows (an id from animations/catalog.js; the key is still called "scene"). */
export const sceneFor = (state, displayId) => (displayId != null && state.perDisplay && state.perDisplay[displayId]) || state.scene;

/** The clock the wall reads (the browser preview swaps in a sped-up demo day). */
export const clock = { now: () => new Date() };

/** The moment the wall shows, as a Date. */
export function wallDate(state, now = clock.now()) {
  if (state.follow || state.held == null) return now;
  return dateAtMinute(now, state.held);
}
