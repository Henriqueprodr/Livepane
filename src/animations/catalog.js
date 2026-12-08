// Every wallpaper Livepane can show, as plain data (no drawing), so the main process can use it too.
//   kind        how it is drawn: "sunwall" (sunlight on a wall, render.js), "css", "svg", "canvas", "webgl" or "video"
//   collection  where it is listed
//   usesSun     follows the sun where you are (the day slider, place, overcast and weather apply)
//   moving      redrawn many times a second (otherwise every few seconds)
//   tone        the colour shown while the window loads, so it never flashes black or white
//   backdrop    what the panel's frosted glass shows behind it (the sun scenes paint the real wall there instead)
//   options     the animation's own settings: { key, label, type: "switch" | "choice", default, choices? }
//   maxFps      (optional) never drawn faster than this, whatever the frame-rate setting

import { SCENES } from "../scenes.js";

export const COLLECTIONS = [
  { id: "light", name: "Light & Shadow", blurb: "Sunlight through a window, following the real sun where you are" },
  { id: "ambient", name: "Ambient", blurb: "Slow abstract motion" },
  { id: "scenes", name: "Scenes", blurb: "Little moving places" },
  { id: "pixel", name: "Pixel", blurb: "Pixel-art and ASCII rooms and skies" },
];

const STILL_SUN = new Set(["opaline", "jali", "glassblock", "shutters"]);   // their light moves only with the sun

const SUN = SCENES.map(s => ({
  id: s.id, name: s.name, tagline: s.tagline, kind: "sunwall", collection: "light", usesSun: true,
  moving: !STILL_SUN.has(s.id), tone: "#5c5045", backdrop: null, options: [],
}));

const MORE = [
  {
    id: "nebula", name: "Nebula", tagline: "Gas clouds drifting under a dot screen", kind: "css", collection: "ambient",
    tone: "#0b060d", backdrop: "radial-gradient(ellipse at 50% 30%, #2c42c8, transparent 60%), radial-gradient(ellipse at 80% 60%, #de1440, transparent 55%), radial-gradient(ellipse at 50% 70%, #8c1c7c, #0b060d 80%)",
    options: [],
  },
  {
    id: "halftone", name: "Midnight Halftone", tagline: "Blue dot field and a breathing glow", kind: "css", collection: "ambient",
    tone: "#03060c", backdrop: "radial-gradient(ellipse at 50% 10%, #3468ff, #0a1846 45%, #03060c 80%)",
    options: [],
  },
  {
    id: "orb", name: "Liquid Orb", tagline: "A sphere of slowly flowing metal", kind: "webgl", collection: "ambient",
    tone: "#121315", backdrop: "radial-gradient(circle at 50% 45%, #6d7076, #2a2b2e 45%, #121315 80%)",
    options: [{ key: "silver", label: "Silver finish", type: "switch", default: false }],
  },
  {
    id: "koipond", name: "Koi Pond", tagline: "Pixel-art pond with swimming koi", kind: "svg", collection: "scenes",
    tone: "#1a4d57", backdrop: "radial-gradient(ellipse at 40% 35%, #2f7a7f, #1a4d57 55%, #0b2a33 90%)",
    maxFps: 12,   // pixel art: the koi move less than one art pixel a frame at this rate, and the whole picture repaints each frame
    options: [{ key: "frog", label: "Frog on a lily pad", type: "switch", default: true }],
  },
  {
    id: "hillside", name: "Hillside", tagline: "A painted farmhouse in the hills (720p loop)", kind: "video", collection: "scenes",
    tone: "#a08a55", backdrop: "linear-gradient(180deg, #6f9fd0, #d9c07a 60%, #5a4a2a)",
    options: [],
  },
  {
    id: "lofi", name: "Midnight Lo-Fi Studio", tagline: "A pixel-art room at night, lamps on, fog past the window", kind: "css", collection: "pixel",
    tone: "#120a2e", backdrop: "radial-gradient(ellipse at 15% 85%, #6a2a30, transparent 45%), radial-gradient(ellipse at 85% 60%, #5a2a3a, transparent 45%), linear-gradient(180deg, #120a2e, #211035)",
    maxFps: 12, options: [],
  },
  {
    id: "rainywindow", name: "Rainy Window", tagline: "Rain on the window, string lights and a swaying plant", kind: "svg", collection: "pixel",
    tone: "#12142A", backdrop: "radial-gradient(ellipse at 85% 20%, #3b4ab8, transparent 50%), radial-gradient(ellipse at 20% 90%, #a85e46, transparent 45%), linear-gradient(180deg, #13152e, #221a35)",
    maxFps: 12,   // the rain and lights read fine at this rate
    options: [{ key: "look", label: "Look", type: "choice", default: "auto", choices: [["auto", "Day & night"], ["day", "Day"], ["night", "Night"]] }],
  },
  {
    id: "nyx", name: "Nyx", tagline: "A pixel-art night sky behind a fine grid", kind: "canvas", collection: "pixel",
    tone: "#000000", backdrop: "radial-gradient(ellipse at 70% 60%, #3a2a7a, transparent 55%), radial-gradient(ellipse at 30% 30%, #1d1850, #000 75%)",
    maxFps: 8, options: [{ key: "twinkle", label: "Twinkling stars", type: "switch", default: true }],
  },
  {
    id: "pixelcats", name: "Pixel Cats", tagline: "Two pixel-art cats in a sunny room", kind: "canvas", collection: "pixel",
    tone: "#f3e3cf", backdrop: "radial-gradient(ellipse at 25% 40%, #f0a060, transparent 50%), linear-gradient(180deg, #f6eadc, #e8c9a2)",
    maxFps: 4, options: [],
  },
  {
    id: "lighthouse", name: "Lighthouse", tagline: "An ASCII seascape: a sweeping beam, waves and a passing boat", kind: "canvas", collection: "pixel",
    tone: "#060914", backdrop: "radial-gradient(ellipse at 80% 40%, #6b4a26, transparent 40%), linear-gradient(180deg, #060914, #141a36 60%, #17284a)",
    maxFps: 10, options: [{ key: "beam", label: "Lighthouse beam", type: "switch", default: true }],
  },
].map(a => Object.assign({ usesSun: false, moving: true }, a));

export const CATALOG = [...SUN, ...MORE];
export const CATALOG_BY_ID = Object.fromEntries(CATALOG.map(a => [a.id, a]));
export const ANIMATION_IDS = CATALOG.map(a => a.id);
export const DEFAULT_ID = "blinds";

/** The catalog entry for an id (unknown ids fall back to the default). */
export const entry = id => CATALOG_BY_ID[id] || CATALOG_BY_ID[DEFAULT_ID];

/** An animation's options with their defaults filled in. */
export function optionsFor(state, id) {
  const e = entry(id), out = {};
  for (const o of e.options) out[o.key] = o.default;
  return Object.assign(out, (state && state.animOptions && state.animOptions[e.id]) || {});
}
