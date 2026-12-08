// Keeps a full-screen canvas painted with the wall (the Light & Shadow animations; the others are run by animations/stage.js). Scenes that move (leaves, water, rain, rainbows) are drawn ~20 times a second;
// the light itself follows the sun, so otherwise a redraw every few seconds is plenty. Scrubbing redraws at once.
// Coming back into view (another Space, Mission Control, uncovering the desktop, waking up) redraws at once too, synchronously,
// so a stale frame is never what appears.

import { WallRenderer, placement } from "./render.js";
import { SCENE_BY_ID } from "./scenes.js";
import { wallDate } from "./store.js";
import { entry } from "./animations/catalog.js";

/**
 * opts: scale (fraction of device pixels), fps, still (no motion), onPainted() after the first frame, debug(msg),
 *       live() -> { fps, scale, still } read on every frame (the Mac app's settings).
 */
export function mountWall(canvas, getState, opts = {}) {
  const r = new WallRenderer(canvas);
  let lastKey = "", lastDraw = 0, paused = false, dirty = true, painted = false, lastTs = 0;
  const cfg = () => {
    const l = opts.live ? opts.live() : {};
    return { scale: l.scale || opts.scale || 0.5, fps: l.fps || opts.fps || 20, still: !!(l.still || opts.still) };
  };
  // a window much taller than a screen shows a 16:9 wall cropped: from the middle (as a cover picture), or on a phone-sized
  // window around the patch of light, gliding after it (as the original does on a phone)
  const narrow = () => innerWidth / innerHeight < 1.2;
  const follows = () => innerWidth <= 760;
  const pan = { L: null, v: 0, t: 0, target: 0 };
  let curScale = 0;
  function size() {
    const c = cfg(); curScale = c.scale;
    const dpr = window.devicePixelRatio || 1, cw = narrow() ? innerHeight * 16 / 9 : innerWidth;
    canvas.style.width = narrow() ? cw + "px" : ""; if (!narrow()) canvas.style.transform = "";
    const w = Math.max(16, Math.round(cw * dpr * c.scale)), h = Math.max(16, Math.round(innerHeight * dpr * c.scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
  }
  function draw(ts) {
    const s = getState(); if (!s) return false;
    const c = cfg();
    if (c.scale !== curScale) size();
    const place = s.place || { lat: 48.1351, lon: 11.582 };
    const date = wallDate(s);
    const key = `${s.scene}|${s.overcast}|${place.lat}|${place.lon}|${s.follow}|${s.held}|${JSON.stringify(s.tuning || null)}`;
    const every = interval(s, c);
    if (!dirty && key === lastKey && ts - lastDraw < every - 8) return false;
    const full = dirty || key !== lastKey;
    lastKey = key; lastDraw = ts; dirty = false;
    const info = r.render({ scene: s.scene, date, lat: place.lat, lon: place.lon, overcast: s.overcast, t: ts / 1000, tuning: s.tuning }, { incremental: true, full });
    if (narrow() && !follows()) pan.target = Math.max(0, (innerHeight * 16 / 9 - innerWidth) / 2);
    else if (narrow() && info) {
      const P = placement(SCENE_BY_ID[s.scene] || SCENE_BY_ID.blinds, 1, 1, info.u, info.ef, s.scene), cw = innerHeight * 16 / 9;
      pan.target = Math.min(Math.max(P.x * cw - innerWidth / 2, 0), Math.max(0, cw - innerWidth));
    }
    if (!painted) { painted = true; requestAnimationFrame(() => opts.onPainted && opts.onPainted()); }
    return true;
  }
  // Sleep until the next frame is due instead of waking on every display refresh (up to 120 times a second), which kept
  // the page and the GPU busy even while a still scene only changes every few seconds.
  const interval = (s, c) => (paused || document.hidden ? 5000 : s && entry(s.scene).moving && !c.still ? 1000 / c.fps : 4000);   // paused: barely wake
  let timer = 0, queued = false;
  function schedule() {
    clearTimeout(timer);
    const wait = Math.max(0, lastDraw + interval(getState(), cfg()) - performance.now());
    timer = setTimeout(tick, wait);
  }
  function tick() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  let dead = false;
  function frame(ts) {
    queued = false;
    if (dead) return;
    if (opts.debug && lastTs && ts - lastTs > interval(getState(), cfg()) + 1500) opts.debug(`frame gap ${Math.round(ts - lastTs)} ms`);
    lastTs = ts;
    if (!(paused || document.hidden)) draw(ts);
    schedule();
  }
  // back in view: draw right now, without waiting for the next tick
  const now = why => { if (opts.debug) opts.debug(`redraw: ${why} hidden=${document.hidden}`); if (paused || document.hidden) return; dirty = true; draw(performance.now()); schedule(); };
  const onVis = () => now("visibilitychange"), onShow = () => now("pageshow"), onFocus = () => now("focus");
  document.addEventListener("visibilitychange", onVis);
  addEventListener("pageshow", onShow);
  addEventListener("focus", onFocus);
  let gliding = false;
  const startGlide = () => { if (!gliding && narrow()) { gliding = true; pan.t = 0; requestAnimationFrame(glide); } };
  function glide(ts) {   // a critically damped spring toward the patch; runs only while the window is narrow
    if (dead || !narrow()) { pan.L = null; gliding = false; return; }
    requestAnimationFrame(glide);
    const dt = Math.min(0.05, (ts - (pan.t || ts)) / 1000), w = 2.6; pan.t = ts;
    if (pan.L === null || !follows()) { pan.L = pan.target; pan.v = 0; }
    pan.v += (w * w * (pan.target - pan.L) - 2 * w * pan.v) * dt; pan.L += pan.v * dt;
    canvas.style.transform = `translate3d(${(-pan.L).toFixed(2)}px,0,0)`;
  }
  startGlide();
  const onResize = () => { size(); startGlide(); tick(); };
  addEventListener("resize", onResize);
  size();
  tick();
  return {
    kick() { dirty = true; if (!painted) draw(performance.now()); else tick(); },
    pause(p) { const was = paused; paused = p; dirty = true; if (was && !p) now("resume"); },
    renderer: r,
    destroy() {
      dead = true; clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
      removeEventListener("pageshow", onShow); removeEventListener("focus", onFocus); removeEventListener("resize", onResize);
    },
  };
}
