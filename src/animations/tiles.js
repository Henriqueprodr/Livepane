// Picker tiles for every animation (the panel, the Wallpaper and Rotation settings), each with a small still of it.
// Light & Shadow stills are redrawn as the sun moves; the others are drawn once (and again when their options change).
//
// makeTiles(host, { onClick(id), grouped }) -> { tiles: [{ b, id, entry }], paint(state, force), filter(collectionId | null) }
//   grouped: a heading per collection, each with its own grid (.tiles); otherwise host itself is the grid

import { CATALOG, COLLECTIONS, optionsFor } from "./catalog.js";
import { createAnimation, drawShaderThumb } from "./kinds.js";
import { WallRenderer } from "../render.js";
import { wallDate } from "../store.js";
import { minuteOfDay } from "../sun.js";

const TW = 192, TH = 108, THUMB_T = 14;   // a moment in each animation where it looks like itself
let sunR = null;

export function makeTiles(host, { onClick, grouped = false } = {}) {
  const tiles = [];
  const groups = grouped ? COLLECTIONS.map(c => ({ c, items: CATALOG.filter(a => a.collection === c.id) })) : [{ c: null, items: CATALOG }];
  for (const g of groups) {
    let grid = host;
    if (g.c) {
      const h = document.createElement("h3"); h.className = "coll";
      h.innerHTML = "<span></span><small></small>"; h.firstChild.textContent = g.c.name; h.lastChild.textContent = g.c.blurb;
      grid = document.createElement("div"); grid.className = "tiles";
      host.append(h, grid);
    }
    for (const a of g.items) {
      const b = document.createElement("button");
      b.className = "tile"; b.title = a.tagline; b.setAttribute("aria-label", a.name); b.dataset.coll = a.collection;
      b.innerHTML = `<div class="pad"><div class="thumb"></div></div><span></span>`;
      b.lastChild.textContent = a.name;
      b.onclick = () => onClick && onClick(a.id);
      grid.append(b);
      tiles.push({ b, id: a.id, entry: a, thumb: b.querySelector(".thumb"), inst: null, canvas: null, key: "" });
    }
  }

  let sunKey = "";
  function paint(state, force) {
    const place = state.place || { lat: 48.1351, lon: 11.582 };
    const date = wallDate(state);
    const sk = `${Math.floor(minuteOfDay(date) / 5)}|${state.overcast}|${place.lat}|${place.lon}|${JSON.stringify(state.tuning)}`;
    const sunDue = force || sk !== sunKey;
    if (sunDue) sunKey = sk;
    for (const t of tiles) {
      const kind = t.entry.kind;
      if (kind === "sunwall") {
        if (!sunDue) continue;
        if (!t.canvas) { t.canvas = document.createElement("canvas"); t.canvas.width = TW; t.canvas.height = TH; t.thumb.append(t.canvas); }
        if (!sunR) { const c = document.createElement("canvas"); c.width = TW; c.height = TH; sunR = new WallRenderer(c); }
        sunR.render({ scene: t.id, date, lat: place.lat, lon: place.lon, overcast: state.overcast, t: 3, tuning: state.tuning });
        t.canvas.getContext("2d").drawImage(sunR.canvas, 0, 0);
        continue;
      }
      const view = Object.assign({}, state, { scene: t.id });
      const k = JSON.stringify([optionsFor(state, t.id), state.tuning && state.tuning.brightness]);
      if (!force && k === t.key) continue;
      t.key = k;
      if (kind === "webgl") {
        if (!t.canvas) { t.canvas = document.createElement("canvas"); t.canvas.width = TW * 2; t.canvas.height = TH * 2; t.thumb.append(t.canvas); }
        drawShaderThumb(t.canvas.getContext("2d"), t.id, view, THUMB_T);
      } else {
        if (!t.inst) t.inst = createAnimation(t.thumb, t.id, { thumb: true, virtual: { w: 1440, h: 810 } });
        t.inst.frame(view, THUMB_T);
      }
    }
  }

  function filter(coll) { for (const t of tiles) t.b.hidden = !!coll && t.entry.collection !== coll; }
  return { tiles, paint, filter };
}

/** One still of animation id in el (a box with a size), e.g. a display's row in Settings. Returns a function to redraw it. */
export function stillInto(el, id, { w = TW, h = TH } = {}) {
  const a = CATALOG.find(x => x.id === id) || CATALOG[0];
  el.innerHTML = "";
  let canvas = null, inst = null, r = null;
  if (a.kind === "sunwall" || a.kind === "webgl") {
    canvas = document.createElement("canvas"); canvas.width = w * 2; canvas.height = h * 2;
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    el.append(canvas);
    if (a.kind === "sunwall") r = new WallRenderer(canvas);
  } else inst = createAnimation(el, a.id, { thumb: true, virtual: { w: 1440, h: 810 } });
  return state => {
    const view = Object.assign({}, state, { scene: a.id });
    if (r) { const p = state.place || { lat: 48.1351, lon: 11.582 }; r.render({ scene: a.id, date: wallDate(state), lat: p.lat, lon: p.lon, overcast: state.overcast, t: 3, tuning: state.tuning }); }
    else if (canvas) drawShaderThumb(canvas.getContext("2d"), a.id, view, THUMB_T);
    else inst.frame(view, THUMB_T);
  };
}
