// How each kind of animation is put on a page. Every instance has the same small interface:
//   frame(view, t)   draw (or seek to) animation time t, in seconds, with the app state view (scene, tuning, animOptions...)
//   setPaused(p)     only matters for video, which plays by itself
//   destroy()
// The wallpaper drives frame() from its own clock (stage.js), so every kind gets the same frame-rate cap, speed and pause rules.
//
//   css / svg   page content inside a shadow root (its styles can't leak out, nor the app's in). Its CSS animations are paused
//               and seeked by the Web Animations API instead of running on their own at the display's refresh rate.
//               (No SMIL: Chromium lays out an SVG holding <animate> elements on every display frame even while paused, so a
//               spec with SMIL in its art takes it out and sets the values itself from tick(root, t).)
//   canvas      a 2D canvas drawn by a small module (setup + draw), e.g. pixel art scaled up or a grid of ASCII glyphs.
//   webgl       one full-screen fragment shader.
//   video       a looping, muted <video>; small previews show its poster picture instead.
//   sunwall     sunlight on a wall (render.js). The full-screen wallpaper uses wall.js for these; previews draw them here.

import { NEBULA_CSS, NEBULA_HTML, NEBULA_PROPS } from "./nebula.js";
import { HALFTONE_CSS, HALFTONE_HTML } from "./halftone.js";
import { KOI_CSS, koiHtml } from "./koipond.js";
import { LOFI_CSS, LOFI_HTML } from "./lofi.js";
import { LOFI_PROPS } from "./lofi-art.js";   // registered on the page: a shadow root ignores @property
import { RAINY_CSS, rainyHtml, rainyNight, rainyLayout, rainyTick } from "./rainywindow.js";
import { NYX } from "./nyx.js";
import { CATS } from "./pixelcats.js";
import { LIGHTHOUSE } from "./lighthouse.js";
import { ORB_FRAG, orbUniforms } from "./orb.js";
import { entry, optionsFor } from "./catalog.js";
import { WallRenderer } from "../render.js";
import { wallDate } from "../store.js";

const DOM = {
  nebula: { css: NEBULA_CSS, html: () => NEBULA_HTML, props: NEBULA_PROPS },
  halftone: { css: HALFTONE_CSS, html: () => HALFTONE_HTML },
  koipond: { css: KOI_CSS, html: koiHtml, expandUses: true },
  lofi: { css: LOFI_CSS, html: () => LOFI_HTML, props: LOFI_PROPS, design: { h: 1000 } },   // drawn in fixed pixels for a ~1000px-tall pane
  rainywindow: { css: RAINY_CSS, html: rainyHtml, expandUses: true, layout: rainyLayout, tick: rainyTick, derive: (o, view) => Object.assign({}, o, { night: rainyNight(o, view) }) },
};
const CANVAS = { nyx: NYX, pixelcats: CATS, lighthouse: LIGHTHOUSE };
const SHADERS = { orb: { frag: ORB_FRAG, uniforms: orbUniforms } };
// media files sit next to the page that shows them (the wallpaper, the panel, settings, the preview and the screen saver alike)
export const MEDIA = {
  hillside: { src: "animations/media/hillside.mp4", poster: "animations/media/hillside.webp" },
};

const fill = "position:absolute;left:0;top:0;width:100%;height:100%;display:block;";
const speedOf = view => (view && view.tuning && typeof view.tuning.speed === "number" ? view.tuning.speed : 1);
const brightnessFilter = view => { const b = view && view.tuning ? view.tuning.brightness : 1; return b && Math.abs(b - 1) > 0.01 ? `brightness(${b})` : ""; };

// An SVG <use> draws a private copy of what it points at, and the browser animates that copy on its own, out of reach of
// getAnimations(): it would keep running at the display's full rate while everything else is paused. So each <use> is replaced
// by a real copy, in place, before the animations are collected.
const SVGNS = "http://www.w3.org/2000/svg";
function expandUses(root) {
  for (let pass = 0; pass < 6; pass++) {
    const uses = root.querySelectorAll("use");
    if (!uses.length) return;
    for (const u of uses) {
      const id = (u.getAttribute("href") || u.getAttribute("xlink:href") || "").replace(/^#/, "");
      const ref = id && root.getElementById(id);
      if (!ref) { u.remove(); continue; }
      const g = document.createElementNS(SVGNS, "g");
      for (const at of [...u.attributes]) if (!["href", "xlink:href", "x", "y", "width", "height"].includes(at.name)) g.setAttribute(at.name, at.value);
      const x = +u.getAttribute("x") || 0, y = +u.getAttribute("y") || 0;
      const t = `${g.getAttribute("transform") || ""}${x || y ? ` translate(${x} ${y})` : ""}`.trim();
      if (t) g.setAttribute("transform", t);
      const c = ref.cloneNode(true);
      c.removeAttribute("id"); c.querySelectorAll("[id]").forEach(e => e.removeAttribute("id"));
      g.append(c);
      u.replaceWith(g);
    }
  }
}

const registered = new Set();
function registerProps(list) {
  for (const p of list || []) {
    if (registered.has(p.name)) continue;
    registered.add(p.name);
    try { CSS.registerProperty(p); } catch { /* already registered by an earlier page load */ }
  }
}

// ---------- css / svg ----------
class DomAnimation {
  /** opts.virtual {w, h}: lay the content out at that size and scale it down to the box (so a thumbnail looks like the wall) */
  constructor(el, id, opts = {}) {
    this.id = id; this.spec = DOM[id]; this.el = el; this.virtual = opts.virtual || null; this.design = this.spec.design || null;
    registerProps(this.spec.props);
    const box = this.box = document.createElement("div");
    box.style.cssText = fill + "overflow:hidden;";
    if (this.virtual || this.design) box.style.transformOrigin = "0 0";
    if (this.virtual && !this.design) Object.assign(box.style, { width: this.virtual.w + "px", height: this.virtual.h + "px" });
    el.append(box);
    this.root = box.attachShadow({ mode: "open" });
    this.optKey = null; this.anims = null; this.lastFilter = "";
    if (this.virtual || this.design || this.spec.layout) { this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(el); this.fit(); }
  }
  fit() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    if (this.spec.layout) { const v = this.virtual && !this.design; this.spec.layout(this.root, v ? this.virtual.w : w, v ? this.virtual.h : h); }
    if (!this.virtual && !this.design) return;
    if (this.design) {   // the screen's shape at the design height, scaled to fill
      const dh = this.design.h, dw = Math.round(w * dh / h), k = h / dh;
      Object.assign(this.box.style, { width: dw + "px", height: dh + "px", transform: `scale(${k})` });
      return;
    }
    const k = Math.max(w / this.virtual.w, h / this.virtual.h);   // cover
    this.box.style.transform = `translate(${(w - this.virtual.w * k) / 2}px,${(h - this.virtual.h * k) / 2}px) scale(${k})`;
  }
  frame(view, t) {
    let opts = optionsFor(view, this.id);
    if (this.spec.derive) opts = this.spec.derive(opts, view);
    const key = JSON.stringify(opts);
    if (key !== this.optKey) {
      this.optKey = key;
      this.root.innerHTML = `<style>:host{all:initial}${this.spec.css}</style>${this.spec.html(opts)}`;
      if (this.spec.expandUses) expandUses(this.root);
      if (this.spec.layout) this.fit();
      this.anims = null; this.animsTried = false; this.askedOnce = false; this.root.__anim = null;
    }
    const f = brightnessFilter(view);
    if (f !== this.lastFilter) { this.lastFilter = f; this.box.style.filter = f; }
    if (!this.anims || (!this.anims.length && !this.animsTried)) {
      this.anims = this.root.getAnimations(); for (const a of this.anims) a.pause();
      this.animsTried = this.anims.length === 0 && this.askedOnce;   // empty twice in a row: there are none, stop asking
      this.askedOnce = true;
    }
    const ms = Math.max(0, t) * 1000;
    for (const a of this.anims) a.currentTime = ms;
    if (this.spec.tick) this.spec.tick(this.root, Math.max(0, t));
  }
  setPaused() {}
  destroy() { if (this.ro) this.ro.disconnect(); this.box.remove(); }
}

// ---------- canvas ----------
// A spec is { setup(ctx, w, h, opts, env) -> state | Promise<state>, draw(state, ctx, t, opts) -> void, pixel?, dpr? }
//   w, h are device pixels; setup runs again when the size or the options change. pixel: nearest-neighbour scaling.
//   env.redraw() asks for the last frame to be drawn again (when a picture finishes loading after a single-frame thumbnail).
class CanvasAnimation {
  constructor(el, id, opts = {}) {
    this.id = id; this.spec = CANVAS[id]; this.el = el; this.opts = opts;
    const c = this.canvas = document.createElement("canvas");
    c.style.cssText = fill + (this.spec.pixel ? "image-rendering:pixelated;" : "");
    el.append(c);
    this.ctx = c.getContext("2d", { alpha: false });
    this.key = ""; this.state = null; this.gen = 0; this.last = null; this.lastFilter = "";
  }
  frame(view, t) {
    this.last = [view, t];
    const maxDpr = this.spec.dpr || 2, dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.max(16, Math.round(this.el.clientWidth * dpr)), h = Math.max(16, Math.round(this.el.clientHeight * dpr));
    const opts = optionsFor(view, this.id), key = `${w}x${h}|${JSON.stringify(opts)}`;
    if (key !== this.key) {
      this.key = key; const gen = ++this.gen;
      if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
      this.ctx.imageSmoothingEnabled = !this.spec.pixel;
      this.state = null;
      const env = { redraw: () => { if (gen === this.gen && this.last) this.frame(...this.last); } };
      Promise.resolve(this.spec.setup(this.ctx, w, h, opts, env)).then(st => {
        if (gen !== this.gen) return;
        this.state = st; this.ctx.imageSmoothingEnabled = !this.spec.pixel; env.redraw();
      }).catch(e => console.error(this.id, e));
    }
    if (this.state) this.spec.draw(this.state, this.ctx, Math.max(0, t), opts);
    const f = brightnessFilter(view);
    if (f !== this.lastFilter) { this.lastFilter = f; this.canvas.style.filter = f; }
  }
  setPaused() {}
  destroy() { this.gen++; if (this.state && this.state.close) this.state.close(); this.canvas.remove(); }
}

// ---------- webgl ----------
class ShaderRunner {
  constructor(canvas, frag) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
    const prog = this.prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }"));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); this.gl = null; return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, "position");
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    this.loc = {};
  }
  draw(w, h, uniforms) {
    const gl = this.gl; if (!gl || gl.isContextLost()) return false;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    gl.viewport(0, 0, w, h);
    const set = (name, v) => {
      if (!(name in this.loc)) this.loc[name] = gl.getUniformLocation(this.prog, name);
      const l = this.loc[name]; if (!l) return;
      if (Array.isArray(v)) gl.uniform2f(l, v[0], v[1]); else gl.uniform1f(l, v);
    };
    set("size", [w, h]);
    for (const [k, v] of Object.entries(uniforms)) set(k, v);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    return true;
  }
}

class ShaderAnimation {
  /** opts.scale: fraction of device pixels to draw (the wallpaper's Render quality) */
  constructor(el, id, opts = {}) {
    this.id = id; this.spec = SHADERS[id]; this.el = el; this.opts = opts;
    const c = this.canvas = document.createElement("canvas");
    c.style.cssText = fill;
    el.append(c);
    this.runner = new ShaderRunner(c, this.spec.frag);
    this.lastFilter = "";
  }
  frame(view, t) {
    const scale = typeof this.opts.scale === "function" ? this.opts.scale() : this.opts.scale || 1;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(16, Math.round(this.el.clientWidth * dpr * scale)), h = Math.max(16, Math.round(this.el.clientHeight * dpr * scale));
    this.runner.draw(w, h, this.spec.uniforms(t, optionsFor(view, this.id)));
    const f = brightnessFilter(view);
    if (f !== this.lastFilter) { this.lastFilter = f; this.canvas.style.filter = f; }
  }
  setPaused() {}
  destroy() { const ext = this.runner.gl && this.runner.gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); this.canvas.remove(); }
}

/** One shared offscreen GL canvas for thumbnails, copied into ordinary canvases, so a page never holds many GL contexts. */
let sharedRunners = null;
export function drawShaderThumb(ctx, id, view, t) {
  const spec = SHADERS[id]; if (!spec) return;
  sharedRunners ||= {};
  const r = sharedRunners[id] ||= new ShaderRunner(document.createElement("canvas"), spec.frag);
  const { width: w, height: h } = ctx.canvas;
  if (r.draw(w, h, spec.uniforms(t, optionsFor(view, id)))) ctx.drawImage(r.canvas, 0, 0, w, h);
}

// ---------- video ----------
class VideoAnimation {
  constructor(el, id, opts = {}) {
    this.id = id; this.m = MEDIA[id]; this.lastFilter = "";
    if (opts.thumb) {
      const img = this.node = document.createElement("img");
      img.src = this.m.poster; img.alt = ""; img.style.cssText = fill + "object-fit:cover;";
      el.append(img);
      return;
    }
    const v = this.node = this.video = document.createElement("video");
    Object.assign(v, { muted: true, loop: true, playsInline: true, autoplay: true, poster: this.m.poster, src: this.m.src });
    v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    v.style.cssText = fill + "object-fit:cover;";
    el.append(v);
    this.paused = false;
    v.play().catch(() => {});
  }
  frame(view) {
    const f = brightnessFilter(view);
    if (f !== this.lastFilter) { this.lastFilter = f; this.node.style.filter = f; }
    const v = this.video; if (!v) return;
    const sp = speedOf(view), want = !this.paused && sp > 0.01;
    if (want) { const rate = Math.min(4, Math.max(0.25, sp)); if (Math.abs(v.playbackRate - rate) > 0.001) v.playbackRate = rate; if (v.paused) v.play().catch(() => {}); }
    else if (!v.paused) v.pause();
  }
  setPaused(p) { if (p === this.paused) return; this.paused = p; if (this.video) { if (p) this.video.pause(); else this.video.play().catch(() => {}); } }
  destroy() { if (this.video) { this.video.pause(); this.video.removeAttribute("src"); this.video.load(); } this.node.remove(); }
}

// ---------- sunwall (previews only) ----------
class SunPreview {
  constructor(el, id, opts = {}) {
    this.id = id;
    const c = this.canvas = document.createElement("canvas");
    c.width = opts.width || 640; c.height = opts.height || 360;
    c.style.cssText = fill;
    el.append(c);
    this.r = new WallRenderer(c);
  }
  /** extra.date: draw this moment instead of the state's (the panel while the slider is dragged) */
  frame(view, t, extra = {}) {
    const place = view.place || { lat: 48.1351, lon: 11.582 };
    this.r.render({ scene: this.id, date: extra.date || wallDate(view), lat: place.lat, lon: place.lon, overcast: view.overcast, t, tuning: view.tuning });
  }
  setPaused() {}
  destroy() { this.canvas.remove(); }
}

/** A new instance of animation id inside el (which should be position:relative or absolute, with a size). */
export function createAnimation(el, id, opts = {}) {
  const e = entry(id);
  switch (e.kind) {
    case "css": case "svg": return new DomAnimation(el, e.id, opts);
    case "canvas": return new CanvasAnimation(el, e.id, opts);
    case "webgl": return new ShaderAnimation(el, e.id, opts);
    case "video": return new VideoAnimation(el, e.id, opts);
    default: return new SunPreview(el, e.id, opts);
  }
}

/**
 * A small view (the panel's preview, a settings hero) that shows whichever animation the state picks, switching kind as needed.
 * show(view, t, extra) draws one frame.
 */
export class Preview {
  constructor(el, opts = {}) { this.el = el; this.opts = Object.assign({ virtual: { w: 1440, h: 810 } }, opts); this.id = null; this.inst = null; }
  show(view, t, extra) {
    const id = entry(view.scene).id;
    if (id !== this.id) { if (this.inst) this.inst.destroy(); this.id = id; this.inst = createAnimation(this.el, id, this.opts); }
    this.inst.frame(view, t, extra);
  }
  get kind() { return entry(this.id).kind; }
  destroy() { if (this.inst) this.inst.destroy(); this.inst = null; this.id = null; }
}
