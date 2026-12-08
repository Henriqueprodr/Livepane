// The full-screen wallpaper: shows whichever animation the state picks, filling el, and switches when it changes.
// Light & Shadow scenes run on wall.js (it only repaints the moving patch of light). Every other kind is drawn here from one
// clock: a frame every 1000/fps ms, sleeping in between, frozen while paused, hidden or held still on battery, with the
// clock running at the Motion speed setting so changing it never makes the animation jump.
//
// mountStage(el, getView, opts) with opts as wall.js takes them:
//   live() -> { fps, scale, still }, onPainted() after the first frame, debug(msg), fps, scale, still, startT (the clock's start)
// returns { kick(), pause(p) }: kick() after the state changes.

import { mountWall } from "../wall.js";
import { entry } from "./catalog.js";
import { createAnimation } from "./kinds.js";

export function mountStage(el, getView, opts = {}) {
  let cur = null;   // { id, kind, wall | inst, canvas }
  let paused = false, painted = false;
  const cfg = () => {
    const l = opts.live ? opts.live() : {};
    return { scale: l.scale || opts.scale || 0.5, fps: l.fps || opts.fps || 20, still: !!(l.still || opts.still) };
  };
  const firstPaint = () => { if (!painted) { painted = true; requestAnimationFrame(() => opts.onPainted && opts.onPainted()); } };

  // the clock for the non-sun kinds
  let animT = opts.startT != null ? opts.startT : (Date.now() / 1000) % 3600, lastNow = 0, timer = 0, queued = false;   // not always the same first frame
  const clockStep = () => {
    const now = performance.now(), v = getView();
    const sp = v && v.tuning && typeof v.tuning.speed === "number" ? v.tuning.speed : 1;
    if (lastNow && !paused && !document.hidden && !cfg().still) animT += Math.min(0.25, (now - lastNow) / 1000) * sp;
    lastNow = now;
  };
  function drawNow() {
    if (!cur || cur.wall) return;
    const v = getView(); if (!v) return;
    clockStep();
    if (cur.kind === "video") cur.inst.setPaused(paused || document.hidden || cfg().still);
    cur.inst.frame(v, animT);
    firstPaint();
  }
  function schedule() {
    clearTimeout(timer);
    if (!cur || cur.wall) return;
    const c = cfg();
    const fps = Math.min(c.fps, entry(cur.id).maxFps || 120);
    const wait = paused || document.hidden ? 5000   // nothing to draw: barely wake (pause(false) and coming back into view draw at once)
      : c.still || cur.kind === "video" ? 1000 : 1000 / fps;   // a video plays by itself: only check its state now and then
    timer = setTimeout(() => { if (!queued) { queued = true; requestAnimationFrame(frame); } }, wait);
  }
  function frame() {
    queued = false;
    if (!(paused || document.hidden)) drawNow(); else clockStep();
    schedule();
  }

  function use(id) {
    const e = entry(id);
    if (cur && cur.id === e.id) return;
    if (cur) { if (cur.wall) { cur.wall.destroy(); cur.canvas.remove(); } else cur.inst.destroy(); }
    clearTimeout(timer);
    if (opts.debug) opts.debug(`animation ${e.id} (${e.kind})`);
    if (e.kind === "sunwall") {
      const canvas = document.createElement("canvas");
      canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;display:block";
      el.append(canvas);
      const wall = mountWall(canvas, getView, Object.assign({}, opts, { onPainted: firstPaint }));
      cur = { id: e.id, kind: e.kind, wall, canvas };
      if (paused) wall.pause(true);
    } else {
      cur = { id: e.id, kind: e.kind, inst: createAnimation(el, e.id, { scale: () => cfg().scale }) };
      if (paused) cur.inst.setPaused(true);
      lastNow = 0; drawNow(); schedule();
    }
    document.body.style.background = e.tone;
  }

  const back = () => { if (cur && !cur.wall && !paused && !document.hidden) { drawNow(); schedule(); } };
  document.addEventListener("visibilitychange", () => { if (cur && !cur.wall) cur.inst.setPaused(paused || document.hidden); back(); });
  addEventListener("pageshow", back);
  addEventListener("focus", back);

  const v0 = getView(); if (v0) use(v0.scene);
  return {
    kick() {
      const v = getView(); if (!v) return;
      use(v.scene);
      if (cur.wall) cur.wall.kick(); else { drawNow(); schedule(); }
    },
    pause(p) {
      paused = p;
      if (!cur) return;
      if (cur.wall) cur.wall.pause(p);
      else { cur.inst.setPaused(p || document.hidden); if (!p) back(); }
    },
  };
}
