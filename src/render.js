// Paints sunlight on a wall for a place and a moment.
//  - The wall's own colour comes from the sky: near black at night, slate blue in the blue hour, deep orange around sunrise and
//    sunset, an even warm grey through the day (it barely changes between mid-morning and early evening, as on a real wall).
//  - Direct sunlight is the scene's gobo (window, blinds, plants) thrown onto the wall the way the sun throws it: the window's
//    vertical edges stay vertical, its horizontal edges tilt, the patch drifts right to left through the day, sits lower when the
//    sun is high and widens toward evening. Things farther from the wall (leaves) cast softer shadows than the window itself.
//  - The bright sky also comes through the window as a faint, very soft glow (all you see in the blue hour), and at night a
//    distant streetlight throws a dim warm copy of the window.
// Colours are calibrated against the published reference renders (sRGB, for a reference wall); other walls scale by albedo.

import { sunPosition, sunDay, minuteOfDay } from "./sun.js";
import { SCENE_BY_ID } from "./scenes.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const REF_ALBEDO = [0.64, 0.56, 0.47];

// sun elevation (degrees) -> wall colour, direct light added on top, skylight glow through the window (sRGB 0..255, reference wall)
const WALL = [[-90, [9, 6, 2]], [-11.5, [9, 6, 2]], [-10, [15, 9, 4]], [-8.6, [27, 18, 9]], [-6.8, [39, 31, 29]], [-5.2, [34, 37, 48]],
  [-2, [35, 38, 47]], [-0.6, [40, 33, 35]], [0.8, [70, 34, 25]], [2.4, [82, 38, 20]], [4.5, [85, 44, 22]], [6.5, [90, 54, 29]],
  [9.4, [107, 78, 53]], [12.5, [120, 99, 76]], [16, [121, 103, 82]], [25, [120, 105, 86]], [40, [118, 105, 88]], [90, [118, 105, 88]]];
const DIRECT = [[-90, [0, 0, 0]], [-0.9, [0, 0, 0]], [0, [60, 29, 23]], [0.8, [86, 44, 32]], [2.4, [113, 84, 42]], [3.6, [123, 108, 54]],
  [6.5, [131, 131, 87]], [9.4, [134, 139, 113]], [12.5, [128, 131, 118]], [25, [129, 132, 128]], [45, [132, 134, 133]], [90, [132, 134, 133]]];
const GLOW = [[-90, [0, 0, 0]], [-8.5, [0, 0, 0]], [-6.5, [16, 16, 20]], [-4.5, [34, 38, 52]], [-1.5, [32, 34, 40]], [0.5, [18, 14, 14]],
  [4, [10, 8, 6]], [12, [12, 12, 12]], [90, [13, 13, 13]]];
// overcast: the sky is one big soft lamp; walls go cooler and flatter, the window only shows as a broad glow
const WALL_OC = [[-90, [8, 7, 6]], [-10, [9, 9, 10]], [-6, [22, 24, 30]], [-2, [34, 36, 44]], [1, [44, 44, 48]], [5, [60, 58, 58]],
  [12, [77, 75, 71]], [25, [84, 81, 76]], [90, [86, 83, 78]]];
const GLOW_OC = [[-90, [0, 0, 0]], [-7, [0, 0, 0]], [-3, [10, 11, 14]], [2, [12, 12, 13]], [10, [16, 16, 17]], [90, [18, 18, 19]]];
// at night the window shows either moonlight (cool) or a streetlight (warm), on a wall that takes that light's cast
const NIGHT = { moon: { light: [30, 38, 55], wall: [4, 7, 11] }, lamp: { light: [48, 24, 7], wall: [8, 4, 1] } };

function table(T, e) {
  let i = 1; while (i < T.length - 1 && T[i][0] < e) i++;
  const [e0, a] = T[i - 1], [e1, b] = T[i];
  return mix3(a, b, clamp((e - e0) / (e1 - e0))).map(v => v / 255);
}

/** What the sky does to the wall at elevation e. */
export function sky(e, overcast) {
  const lamp = 1 - smooth(-7.6, -5.6, e);
  if (overcast) { const d = table(DIRECT, e), m = (d[0] + d[1] + d[2]) / 3; return { wall: table(WALL_OC, e), direct: [m * 0.6, m * 0.62, m * 0.66], glow: table(GLOW_OC, e), lamp: lamp * 0.35 }; }
  return { wall: table(WALL, e), direct: table(DIRECT, e), glow: table(GLOW, e), lamp };
}

// Where the patch sits. u: day progress (0 sunrise, 1 sunset); ef: elevation as a fraction of today's highest.
// Defaults fitted to the Blinds reference; scenes override any of them in `layout`.
const DEF = { x0: 0.755, x1: 0.33, xc: 0.045, yLo: 0.42, yHi: 0.62, yU: 0.085, h0: 0.72, h1: 0.68, hm: 0.1, s0: 0.7, s1: 1.65, sp: 2.2, shy0: -0.42, shy1: -0.04,
  // skylight glow: where the window shows for light from the whole sky (roughly straight across), and how big
  gx: 0.79, gy: 0.49, gh: 0.42, gs: 0.55 };

export function placement(scene, W, H, u, ef) {
  const L = Object.assign({}, DEF, scene.layout || {});
  const uu = clamp(u, -0.1, 1.1), uc = clamp(u);
  const ph = H * (lerp(L.h0, L.h1, uc) + L.hm * Math.sin(Math.PI * uc));
  const pw = ph * scene.aspect * (L.s0 + (L.s1 - L.s0) * Math.pow(uc, L.sp));
  const x = W * (lerp(L.x0, L.x1, uu) + L.xc * 4 * uc * (1 - uc));
  const y = H * (lerp(L.yLo, L.yHi, Math.pow(clamp(ef), 0.8)) + L.yU * Math.sin(Math.PI * clamp((uc - 0.4) / 0.6)) + (L.yLin || 0) * uc);
  return { x, y, pw, ph, shy: lerp(L.shy0, L.shy1, uc), u: uc, ef };
}
function skyPlacement(scene, W, H, evening) {   // the sky's glow comes in where the low sun does: morning side before noon, evening side after
  const P = placement(scene, W, H, evening ? 1 : 0, 0.05);
  P.ef = 0.5;
  return P;
}
function lampPlacement(scene, W, H) {   // the night light comes in about where the midday sun does, a little higher
  const P = placement(scene, W, H, scene.nightU ?? 0.45, 0.3), k = scene.nightScale ?? 0.75;
  P.y -= H * 0.05; P.ef = 0.3; P.pw *= k; P.ph *= k;
  return P;
}

export class WallRenderer {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext("2d");
    this.A = document.createElement("canvas"); this.B = document.createElement("canvas"); this.L = document.createElement("canvas");
    this.grain = makeGrain();
  }

  /**
   * s: { scene, date, lat, lon, overcast, t, tuning }
   * opt.incremental: this canvas keeps its picture between calls (the wallpaper), so only what moves is repainted;
   * opt.full then still repaints all of it (from the kept layers) once.
   */
  render(s, opt = {}) {
    const scene = SCENE_BY_ID[s.scene] || SCENE_BY_ID.blinds;
    const W = this.canvas.width, H = this.canvas.height, g = this.ctx;
    if (!W || !H) return;
    const pos = sunPosition(s.date, s.lat, s.lon), e = pos.elevation;
    const day = sunDay(s.date, s.lat, s.lon), m = minuteOfDay(s.date);
    let u;
    if (day.rise !== null && day.set !== null && day.set > day.rise) u = (m - day.rise) / (day.set - day.rise);
    else if (day.rise !== null && day.set !== null) u = ((m - day.rise + 1440) % 1440) / ((day.set - day.rise + 1440) % 1440);  // sets after midnight
    else u = 0.5 + (m - day.noon) / 1440;
    const ef = clamp(e / Math.max(12, day.noonEl));
    const T = Object.assign({ brightness: 1, warmth: 0, softness: 1, wallColor: null, grain: 1, speed: 1 }, s.tuning || {});
    const S = sky(e, s.overcast);
    // Settings: warmth tints the sunlight amber (+) or white-blue (-); brightness scales the light
    if (T.warmth) { const k = T.warmth; S.direct = [S.direct[0] * (1 + 0.05 * k), S.direct[1] * (1 - 0.05 * k), S.direct[2] * (1 - 0.3 * k)]; }
    const alb = T.wallColor ? hexAlb(T.wallColor) : scene.albedo;
    const ar = [alb[0] / REF_ALBEDO[0], alb[1] / REF_ALBEDO[1], alb[2] / REF_ALBEDO[2]];
    s = Object.assign({}, s, { t: (s.t || 0) * T.speed, softness: T.softness });

    // some rooms keep their own colour through sunrise and sunset (cool or very pale walls): `neutral` blends the sky's hue out
    let wall = S.wall;
    const night = NIGHT[scene.night || "lamp"];
    if (S.lamp > 0) wall = mix3(wall, night.wall.map(v => v / 255), S.lamp * (s.overcast ? 0.5 : 1));
    if (scene.neutral || scene.dayFloor) {
      const Y = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], D = [111 / 255, 99 / 255, 83 / 255], k = Y(wall) / Y(D);
      if (scene.neutral) wall = mix3(wall, D.map(v => v * k), scene.neutral);
      // very bright rooms (a pool or water outside) stay light until the sun is nearly down
      if (scene.dayFloor) { const want = scene.dayFloor * smooth(-3, 5, e); if (k < want) wall = wall.map(v => v * want / Math.max(k, 0.02)); }
    }
    // the wall, very slightly darker toward the corners
    const base = [wall[0] * ar[0], wall[1] * ar[1], wall[2] * ar[2]].map(v => v * (0.9 + 0.1 * T.brightness));
    const paintBase = g => {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.filter = "none"; g.globalAlpha = 1;
      g.fillStyle = css(base); g.fillRect(0, 0, W, H);
      const vg = g.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.6);
      vg.addColorStop(0, "rgb(255,255,255)"); vg.addColorStop(1, `rgb(${scene.vignette ?? 236},${scene.vignette ?? 236},${scene.vignette ?? 236})`);
      g.globalCompositeOperation = "multiply"; g.fillStyle = vg; g.fillRect(0, 0, W, H);
      if (scene.shade) scene.shade(g, W, H);   // shadows of things in the room, darkening the wall itself
      g.restore();
    };

    const power = (scene.power || 1) * T.brightness;
    // the patch itself is near white on any wall (it is far brighter than the paint's colour), so direct light follows the
    // albedo only a little; the sky glow and the lamp take more of the wall's colour
    const tint = (c, k = 0.15) => [c[0] * ar[0] ** k, c[1] * ar[1] ** k, c[2] * ar[2] ** k];
    // the sky through the window: a faint, very soft glow
    const glow = Math.max(...S.glow) > 0.004 ? { P: skyPlacement(scene, W, H, m > day.noon), color: tint(S.glow, 0.6), k: scene.glowPower ?? 1, blur: s.overcast ? 0.12 : 0.07, plain: true } : null;
    // direct sunlight
    let sun = null;
    if (Math.max(...S.direct) > 0.002 && u > -0.15 && u < 1.15) {
      const fade = smooth(-0.15, 0.0, u) * (1 - smooth(1.0, 1.15, u));
      const P = placement(scene, W, H, u, ef);
      sun = { P, color: tint(S.direct, scene.patchTint ?? 0.15), k: power * fade, blur: s.overcast ? 0.03 : 0, overcast: s.overcast, sun: true };
    }
    // a distant streetlight at night
    const lamp = S.lamp > 0.01 ? { P: lampPlacement(scene, W, H), color: tint(night.light.map(v => v / 255), 0.3), k: S.lamp * (scene.lampPower ?? 1), blur: s.overcast ? 0.04 : 0, lamp: true } : null;
    const info = { e, u, ef };

    if (!opt.incremental) {   // one whole picture (previews, thumbnails, the screen saver)
      this.backKey = null;
      paintBase(g);
      for (const p of [glow, sun, lamp]) if (p) this.light(scene, s, W, H, p, g);
      this.grainOver(g, T, [0, 0, W, H]);
      return info;
    }

    // The wallpaper, frame after frame. What only follows the sun (the wall, the sky's glow, the sunlight bouncing around the
    // room, which takes the two biggest blurs) is kept in layers rebuilt every few seconds; each frame only repaints the
    // rectangle around the patches of light, where the leaves move.
    const key = `${scene.id}|${W}x${H}|${s.overcast}|${s.lat}|${s.lon}|${JSON.stringify(T)}|${Math.floor(s.date.getTime() / BACK_MS)}`;
    let R;
    if (key !== this.backKey) {
      const Bk = this.back || (this.back = document.createElement("canvas")), Bn = this.bounce || (this.bounce = document.createElement("canvas"));
      for (const cv of [Bk, Bn]) { if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H; }
      const gk = Bk.getContext("2d"), gn = Bn.getContext("2d");
      paintBase(gk);
      if (glow) this.light(scene, s, W, H, glow, gk);
      gn.setTransform(1, 0, 0, 1, 0, 0); gn.clearRect(0, 0, W, H);
      this.hasBounce = !!sun;
      if (sun) this.light(scene, s, W, H, { ...sun, only: "bounce" }, gn);
      this.backKey = key; R = [0, 0, W, H];
    } else if (scene.extra || opt.full) R = [0, 0, W, H];   // rainbows and reflections can land anywhere on the wall
    const cur = unite(sun && this.lightRect(scene, s, W, H, sun), lamp && this.lightRect(scene, s, W, H, lamp));
    if (!R) R = unite(cur, this.prevRect);   // also wipe where the patch was last frame
    this.prevRect = cur;
    if (!R) return info;
    { const x0 = Math.max(0, Math.floor(R[0])), y0 = Math.max(0, Math.floor(R[1]));
      R = [x0, y0, Math.min(W, Math.ceil(R[0] + R[2])) - x0, Math.min(H, Math.ceil(R[1] + R[3])) - y0]; }
    if (R[2] <= 0 || R[3] <= 0) return info;

    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.filter = "none"; g.globalAlpha = 1;
    g.beginPath(); g.rect(R[0], R[1], R[2], R[3]); g.clip();
    g.drawImage(this.back, R[0], R[1], R[2], R[3], R[0], R[1], R[2], R[3]);
    if (sun) this.light(scene, s, W, H, { ...sun, only: "sharp", region: R }, g);
    if (this.hasBounce) { g.globalCompositeOperation = "lighter"; g.drawImage(this.bounce, R[0], R[1], R[2], R[3], R[0], R[1], R[2], R[3]); g.globalCompositeOperation = "source-over"; }
    if (lamp) this.light(scene, s, W, H, { ...lamp, region: R }, g);
    this.grainOver(g, T, R);
    g.restore();
    return info;
  }

  // fine plaster grain
  grainOver(g, T, R) {
    if (!this.grain || !(T.grain > 0)) return;
    g.save(); g.globalCompositeOperation = "soft-light"; g.globalAlpha = clamp(0.16 * T.grain, 0, 0.6);
    if (this.grainCtx !== g) { this.grainCtx = g; this.grainPat = g.createPattern(this.grain, "repeat"); }
    g.fillStyle = this.grainPat;
    g.fillRect(R[0], R[1], R[2], R[3]); g.restore();
  }

  /** How far a light's gobo is blurred, in wall pixels: its sharp (window) and far (plants) shadows. */
  blurs(scene, s, P, p) {
    const soft = s.softness || 1, low = 1 + (1 - (P.ef ?? 0.5)) * 0.6, lampK = p.lamp ? 1.3 : 1;
    return {
      sharp: (p.plain ? p.blur : (scene.blurA ?? 0.004) * low + p.blur) * P.ph * soft * lampK,
      far: ((scene.blurB ?? 0.014) * low + p.blur) * P.ph * soft * lampK,
    };
  }

  /** The rectangle a light's patch (sheared gobo plus its blur) can touch on the wall: [x, y, w, h]. */
  lightRect(scene, s, W, H, p) {
    const P = p.P, b = this.blurs(scene, s, P, p);
    const m = 3 * Math.max(b.sharp, b.far) + 4, hx = P.pw / 2, hy = Math.abs(P.shy) * P.pw / 2 + P.ph / 2;
    return [P.x - hx - m, P.y - hy - m, 2 * (hx + m), 2 * (hy + m)];
  }

  /**
   * One light: the gobo in `color`, placed by p.P, composited additively onto g.
   * p.only: "sharp" leaves out the sunlight bouncing around the room, "bounce" draws only that; p.region limits the work to [x, y, w, h].
   */
  light(scene, s, W, H, p, g = this.ctx) {
    const P = p.P, k = p.k;
    if (k <= 0.001) return;
    const R = p.region || [0, 0, W, H];
    const col = p.color.map(v => clamp(v * k, 0, 1));
    const c = {
      t: s.t || 0, light: col,
      tint: (rgb, a = 1) => `rgba(${(255 * clamp(rgb[0] * col[0])) | 0},${(255 * clamp(rgb[1] * col[1])) | 0},${(255 * clamp(rgb[2] * col[2])) | 0},${a})`,
    };
    // gobo resolution follows the patch size on screen
    const GH = Math.max(48, Math.min(720, Math.round(P.ph * 1.1))), GW = Math.max(16, Math.round(GH * scene.aspect));
    const A = this.A, B = this.B, L = this.L;
    for (const cv of [A, B]) { if (cv.width !== GW) cv.width = GW; if (cv.height !== GH) cv.height = GH; }
    const ga = A.getContext("2d"), gb = B.getContext("2d");
    ga.setTransform(1, 0, 0, 1, 0, 0); gb.setTransform(1, 0, 0, 1, 0, 0);
    ga.globalCompositeOperation = gb.globalCompositeOperation = "source-over";
    ga.clearRect(0, 0, GW, GH); gb.clearRect(0, 0, GW, GH);
    ga.save(); scene.aperture(ga, GW, GH, c); ga.restore();
    const hasOcc = !!scene.occluder && !p.plain;
    if (hasOcc) { gb.save(); scene.occluder(gb, GW, GH, c); gb.restore(); }

    if (L.width !== W) L.width = W; if (L.height !== H) L.height = H;
    const gl = L.getContext("2d");
    gl.setTransform(1, 0, 0, 1, 0, 0); gl.clearRect(R[0], R[1], R[2], R[3]); gl.globalCompositeOperation = "source-over";
    const { sharp, far } = this.blurs(scene, s, P, p);
    const T = cv => { gl.setTransform(P.pw / cv.width, P.shy * P.pw / cv.width, 0, P.ph / cv.height, P.x, P.y); gl.drawImage(cv, -cv.width / 2, -cv.height / 2); gl.setTransform(1, 0, 0, 1, 0, 0); };
    gl.filter = sharp > 0.35 ? `blur(${sharp.toFixed(2)}px)` : "none"; T(A);
    if (hasOcc) {
      gl.globalCompositeOperation = "destination-out"; gl.globalAlpha = scene.shadowDepth ?? 0.82;
      gl.filter = `blur(${far.toFixed(2)}px)`; T(B);
      gl.globalCompositeOperation = "source-over"; gl.globalAlpha = 1;
    }
    gl.filter = "none";
    if (scene.extra && p.sun && !p.overcast) { gl.save(); gl.globalCompositeOperation = "lighter"; scene.extra(gl, P, c, W, H); gl.restore(); }

    // onto the wall: the patch, then a little of it bouncing around the room
    const sub = cv => g.drawImage(cv, R[0], R[1], R[2], R[3], R[0], R[1], R[2], R[3]);
    if (scene.glass && p.sun && !p.overcast && p.only !== "bounce") {   // tinted glass also filters what the wall shows inside the patch (amber glass takes out blue)
      const M = this.M || (this.M = document.createElement("canvas"));
      if (M.width !== W) M.width = W; if (M.height !== H) M.height = H;
      const gm = M.getContext("2d"); gm.globalCompositeOperation = "source-over"; gm.clearRect(R[0], R[1], R[2], R[3]);
      gm.drawImage(L, R[0], R[1], R[2], R[3], R[0], R[1], R[2], R[3]);
      gm.globalCompositeOperation = "source-in"; gm.fillStyle = css(scene.glass); gm.fillRect(R[0], R[1], R[2], R[3]);
      g.save(); g.globalCompositeOperation = "multiply"; g.globalAlpha = clamp(k * 1.6); sub(M); g.restore();
    }
    g.save(); g.globalCompositeOperation = "lighter";
    if (p.only !== "bounce") sub(L);
    if (p.sun && p.only !== "sharp") {
      g.filter = `blur(${(P.ph * (p.overcast ? 0.18 : 0.1)).toFixed(1)}px)`; g.globalAlpha = p.overcast ? 0.35 : (scene.bounce ?? 0.14); g.drawImage(L, 0, 0);
      if (!p.overcast) { g.filter = `blur(${(P.ph * 0.5).toFixed(1)}px)`; g.globalAlpha = scene.scatter ?? 0.08; g.drawImage(L, 0, 0); }
    }
    g.restore();
  }
}

const BACK_MS = 10000;   // how often the wallpaper's slow layers (wall, sky glow, bounced light) are rebuilt
// the smallest rectangle holding both [x, y, w, h] (either may be missing)
function unite(a, b) {
  if (!a) return b || null; if (!b) return a;
  const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
  return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y];
}

// a wall colour picked in Settings (#rrggbb): the albedo that shows that colour in daylight
const hexAlb = h => { const n = parseInt(String(h).replace("#", ""), 16); const day = [111, 99, 83]; return [((n >> 16) & 255) / day[0] * REF_ALBEDO[0], ((n >> 8) & 255) / day[1] * REF_ALBEDO[1], (n & 255) / day[2] * REF_ALBEDO[2]]; };
const css = c => `rgb(${(255 * clamp(c[0])) | 0},${(255 * clamp(c[1])) | 0},${(255 * clamp(c[2])) | 0})`;

function makeGrain() {
  const c = document.createElement("canvas"); c.width = c.height = 160;
  const x = c.getContext("2d"), img = x.createImageData(160, 160), d = img.data;
  let seed = 9;
  for (let i = 0; i < d.length; i += 4) { seed = (seed * 16807) % 2147483647; const v = 128 + ((seed / 2147483647) - 0.5) * 60; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  x.putImageData(img, 0, 0);
  return c;
}
