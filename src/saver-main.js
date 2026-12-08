// The screen saver's page: the wallpaper alone, full screen. Settings arrive as window.LIVEPANE_SETTINGS (the app's settings
// file, handed over by the screen saver); without them it picks the place from the clock's time zone and the Blinds scene.
import { mountStage } from "./animations/stage.js";
import { guessPlace } from "./places.js";

const given = (typeof window !== "undefined" && window.LIVEPANE_SETTINGS) || {};
const p = given.place || (() => { const g = guessPlace(); return { name: g.name, country: g.country, lat: g.lat, lon: g.lon }; })();
const state = {
  scene: given.scene || "blinds", overcast: !!given.overcast, place: p, follow: true, held: null,
  tuning: given.tuning || null, animOptions: given.animOptions || {},
};
mountStage(document.body, () => state, { fps: 24, scale: window.LIVEPANE_PREVIEW ? 0.4 : 0.6 });
