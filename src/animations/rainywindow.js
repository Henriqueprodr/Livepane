// Rainy Window: a halftone room with rain on the window, string lights, a swaying plant and a record player, from the T3 Code
// skin "Rainy Window" (t3skins.dev). The skin switched day and night with the system appearance; here the Look option picks,
// and Auto follows the sun where you are.
//
// The picture is one big SVG full of dot-screen masks. Drawn live, every animation tick makes the browser repaint all of it
// (about a whole core). So it is split in two: everything that never moves becomes a picture (an <img>, drawn once per size),
// and only the moving parts (rain, cloud, lights, plant, record, music notes) stay live SVG on top of it.
import { RAINY_SVG } from "./rainywindow-art.js";
import { sunPosition } from "../sun.js";

export const RAINY_CSS = `
.bg { position: absolute; inset: 0; background: #F0EBE1; }
.bg.night { background: #12142A; }
.bg > svg, .bg > img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; will-change: transform; }
`;

/** Is it night for this view? (Look: auto | day | night) */
export function rainyNight(opts, view) {
  if (opts.look === "day") return false;
  if (opts.look === "night") return true;
  const p = (view && view.place) || { lat: 51.5, lon: -0.12 };
  return sunPosition(new Date(), p.lat, p.lon).elevation < -2;
}

const ANIM = /^(animate|animateTransform|animateMotion|set)$/;
const animates = el => [...el.children].some(c => ANIM.test(c.localName));
const hasAnim = el => !!el.querySelector("animate,animateTransform,animateMotion,set,[data-anim]");

// The skin draws its dot screens with masks: a shape inside <g mask=...> shows only where a pattern of white dots is. The
// browser draws each masked group into a layer of its own, again on every frame anything moves, and there are about a hundred
// of them. The same picture comes from filling each of those shapes with a pattern of dots in its own colour (the dots line up
// exactly, as both use the same user space), which costs next to nothing. So masks become patterns here, colours resolved from
// the skin's class rules for day or night.
const SVGNS = "http://www.w3.org/2000/svg";
function classColours(root, night) {
  const out = {}, css = [...root.querySelectorAll("style")].map(x => x.textContent).join("\n");
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const props = Object.fromEntries(m[2].split(";").map(d => d.split(":").map(x => x.trim())).filter(d => d.length === 2));
    for (let sel of m[1].split(",")) {
      sel = sel.trim();
      const isNight = sel.startsWith(".night ");
      if (isNight) { if (!night) continue; sel = sel.slice(7); }
      const c = sel.match(/^\.([\w-]+)$/); if (!c) continue;
      const o = out[c[1]] ||= {};
      for (const k of ["fill", "stroke"]) if (props[k]) o[k] = props[k];
    }
  }
  return out;
}
function unmask(root, night) {
  const colours = classColours(root, night), defs = root.querySelector("defs");
  const dotR = {};   // mask id -> dot radius, from <mask><rect fill="url(#pattern)"> and that pattern's circle
  for (const m of root.querySelectorAll("mask")) {
    const ref = (m.querySelector("rect") || {}).getAttribute?.("fill") || "", pid = (ref.match(/#(\w+)/) || [])[1];
    const c = pid && root.querySelector(`pattern#${pid} circle`); if (c) dotR[m.id] = c.getAttribute("r");
  }
  const made = new Set();
  const dots = (mid, colour) => {
    const id = `d-${mid}-${colour.replace(/[^\w]/g, "")}`;
    if (!made.has(id)) {
      made.add(id);
      const p = document.createElementNS(SVGNS, "pattern");
      for (const [k, v] of [["id", id], ["width", 6], ["height", 6], ["patternUnits", "userSpaceOnUse"]]) p.setAttribute(k, v);
      const c = document.createElementNS(SVGNS, "circle");
      for (const [k, v] of [["cx", 3], ["cy", 3], ["r", dotR[mid]], ["fill", colour]]) c.setAttribute(k, v);
      p.append(c); defs.append(p);
    }
    return `url(#${id})`;
  };
  for (const g of [...root.querySelectorAll("g")]) {
    const cls = (g.getAttribute("class") || "").split(/\s+/), mc = cls.find(c => /^M\w+$/.test(c));
    const mid = mc ? mc.slice(1) : ((g.getAttribute("mask") || "").match(/#(\w+)/) || [])[1];
    if (!mid || !dotR[mid]) continue;
    const shapes = [...g.querySelectorAll("rect,circle,ellipse,path,polygon")];
    if (shapes.some(sh => /url\(/.test(sh.getAttribute("fill") || ""))) continue;   // already a pattern (the floor): left masked
    for (const sh of shapes) {
      const own = (sh.getAttribute("class") || "").split(/\s+/).filter(Boolean);
      const style = Object.fromEntries((sh.getAttribute("style") || "").split(";").map(d => d.split(":").map(x => x.trim())).filter(d => d.length === 2));
      const pick = k => style[k] || own.map(c => colours[c] && colours[c][k]).filter(Boolean).pop();
      const stroked = sh.getAttribute("fill") === "none";
      const colour = pick(stroked ? "stroke" : "fill");
      if (!colour || colour === "transparent") { sh.setAttribute("visibility", "hidden"); continue; }
      sh.style[stroked ? "stroke" : "fill"] = dots(mid, colour);   // inline style: wins over the class rules
    }
    if (mc) g.setAttribute("class", cls.filter(c => c !== mc).join(" ")); else g.removeAttribute("mask");
  }
}

const cache = {};   // night -> { still: Element (the still picture's svg), moving: string }
function split(night) {
  if (cache[night]) return cache[night];
  const root = new DOMParser().parseFromString(RAINY_SVG, "image/svg+xml").documentElement;
  unmask(root, night);
  // the still picture: without anything that animates itself
  const still = root.cloneNode(true);
  for (const el of [...still.querySelectorAll("*")]) if (el.isConnected && animates(el)) el.remove();
  // the moving layer: its styles and definitions, and only the branches that lead to something animated
  const moving = root.cloneNode(true);
  const usesAnim = u => { const ref = moving.querySelector(u.getAttribute("href") || u.getAttribute("xlink:href")); return !!ref && hasAnim(ref); };
  const prune = el => {
    for (const c of [...el.children]) {
      if (c.localName === "defs" || c.localName === "style" || animates(c)) continue;
      if (c.localName === "use") { if (!usesAnim(c)) c.remove(); continue; }
      if (hasAnim(c) || [...c.querySelectorAll("use")].some(usesAnim)) prune(c); else c.remove();
    }
  };
  prune(moving);
  // SMIL: Chromium lays out an SVG on every display frame (120 times a second) for as long as it holds <animate> elements, even
  // with its timeline paused. So each one is read into a data-anim note on the element it moves and taken out; rainyTick() then
  // sets the same values from the wallpaper's own clock.
  for (const a of [...moving.querySelectorAll("animate,animateTransform")]) {
    const el = a.parentElement, at = k => a.getAttribute(k);
    const list = JSON.parse(el.getAttribute("data-anim") || "[]");
    list.push({
      attr: a.localName === "animateTransform" ? "transform" : at("attributeName"), type: at("type"),
      values: (at("values") || `${at("from")};${at("to")}`).split(";").map(v => v.trim().split(/[\s,]+/).map(Number)),
      keyTimes: at("keyTimes") && at("keyTimes").split(";").map(Number),
      splines: at("calcMode") === "spline" && at("keySplines") ? at("keySplines").split(";").map(v => v.trim().split(/[\s,]+/).map(Number)) : null,
      dur: parseFloat(at("dur")), begin: parseFloat(at("begin") || "0") || 0,
    });
    el.setAttribute("data-anim", JSON.stringify(list));
    a.remove();
  }
  return (cache[night] = { still, moving: new XMLSerializer().serializeToString(moving) });
}

// y of a CSS-style cubic bezier (0,0)-(x1,y1)-(x2,y2)-(1,1) at x
function bezier([x1, y1, x2, y2], x) {
  let lo = 0, hi = 1, u = x;
  for (let i = 0; i < 20; i++) {
    const bx = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
    if (Math.abs(bx - x) < 1e-4) break;
    if (bx < x) lo = u; else hi = u;
    u = (lo + hi) / 2;
  }
  return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
}
function valueAt(an, t) {
  const n = an.values.length, p = ((((t - an.begin) % an.dur) + an.dur) % an.dur) / an.dur;
  const kt = an.keyTimes || an.values.map((_, i) => i / (n - 1));
  let i = 0; while (i < n - 2 && p > kt[i + 1]) i++;
  let f = kt[i + 1] > kt[i] ? (p - kt[i]) / (kt[i + 1] - kt[i]) : 0;
  if (an.splines && an.splines[i]) f = bezier(an.splines[i], f);
  return an.values[i].map((v, j) => v + ((an.values[i + 1][j] ?? v) - v) * f);
}

/** Every frame: the values the skin's SMIL animations would have at time t (seconds). */
export function rainyTick(root, t) {
  const els = root.__anim ||= [...root.querySelectorAll("[data-anim]")].filter(el => !el.closest("defs")).map(el => [el, JSON.parse(el.getAttribute("data-anim"))]);
  for (const [el, list] of els) for (const an of list) {
    const v = valueAt(an, t);
    if (an.attr === "transform") el.setAttribute("transform", `${an.type}(${v.map(x => +x.toFixed(3)).join(" ")})`);
    else el.setAttribute(an.attr, +v[0].toFixed(3));
  }
}

export const rainyHtml = opts => `<div class="bg${opts.night ? " night" : ""}"><img alt="">${split(!!opts.night).moving}</div>`;

/**
 * The skin's picture is 1440x1000 and was cropped to fit a chat pane. On a wide screen that would cut off its top (the string
 * lights), so the picture is given the screen's own shape instead: 1000 tall and as wide as the screen. Its right-hand parts
 * are placed from the right edge, so they stay in the corner, and the two strands of lights are stretched to meet again.
 */
export function rainyLayout(root, w, h) {
  const bg = root.querySelector(".bg"), svg = root.querySelector(".bg > svg"), img = root.querySelector(".bg > img");
  if (!bg || !svg || !img || !w || !h) return;
  const vw = Math.round(Math.max(1000 * w / h, 1100)), k = (vw / 2) / 720, night = bg.classList.contains("night");
  const shape = (el, strands) => {
    el.setAttribute("viewBox", `0 0 ${vw} 1000`);
    const s = el.querySelectorAll(strands);
    if (s[0]) s[0].setAttribute("transform", `scale(${k})`);
    if (s[1]) s[1].setAttribute("transform", `scale(${-k} ${k})`);
  };
  shape(svg, ":scope > svg[y='44'] > g");
  const key = `${vw}|${night}`;
  if (img.dataset.key === key) return;
  img.dataset.key = key;
  const still = split(night).still.cloneNode(true);
  shape(still, ":scope > svg[y='44'] > use");
  if (night) still.setAttribute("class", "night");   // its ".night ..." rules then apply inside the picture
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(still));
}
