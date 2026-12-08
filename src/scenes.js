// The sixteen scenes. Each one is a "gobo": what the sunlight passes through on its way to the wall.
//   aperture(g, w, h, c) draws the light that gets through, in the light's colour (c.tint(rgb) multiplies by the current sunlight).
//   occluder(g, w, h, c) draws shadows (plants, frames far from the wall) in black; they are cut out of the light more softly.
//   extra(g, P, c) draws straight onto the wall's light layer (rainbows, reflections), with P the patch placement.
// All drawings are original vector shapes made here.

const TAU = Math.PI * 2;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const lerp = (a, b, t) => a + (b - a) * t;
const ell = (g, x, y, rx, ry, a) => { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), a, 0, TAU); g.fill(); };

// ---------- plant shapes ----------
function leafBlade(g, x, y, len, wid, ang) {  // a pointed leaf from its base
  g.save(); g.translate(x, y); g.rotate(ang); g.beginPath();
  g.moveTo(0, 0); g.quadraticCurveTo(len * 0.45, -wid, len, 0); g.quadraticCurveTo(len * 0.45, wid, 0, 0); g.fill(); g.restore();
}
function curvePoint(p0, p1, p2, t) {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1])];
}
function stem(g, p0, p1, p2, w0, w1) {  // a tapering stem along a quadratic curve
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = curvePoint(p0, p1, p2, i / n), b = curvePoint(p0, p1, p2, (i + 1) / n);
    g.lineWidth = lerp(w0, w1, i / n); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }
}
function oliveBranch(g, w, h, c, seed, p0, p1, p2, leafLen) {
  const r = rng(seed), sway = Math.sin(c.t * 0.55 + seed) * 0.012 * h;
  p1 = [p1[0] + sway, p1[1]]; p2 = [p2[0] + sway * 1.8, p2[1] + sway * 0.4];
  g.lineCap = "round"; stem(g, p0, p1, p2, h * 0.012, h * 0.004);
  for (let i = 3; i < 34; i++) {
    const t = i / 34, [x, y, dx, dy] = curvePoint(p0, p1, p2, t), base = Math.atan2(dy, dx);
    const side = i % 2 ? 1 : -1, flutter = Math.sin(c.t * 1.3 + i * 1.7) * 0.06;
    leafBlade(g, x, y, leafLen * (0.7 + r() * 0.5) * (1 - t * 0.3), leafLen * 0.13, base + side * (0.55 + r() * 0.35) + flutter);
  }
}
function monstera(g, x, y, s, ang, c) {
  // a split-leaf heart: midrib from the stem (y = +0.62s) to the tip (y = -s); slits run from near the midrib out past the edge, angled toward the tip
  g.save(); g.translate(x, y); g.rotate(ang);
  g.beginPath(); g.moveTo(0, s * 0.55);
  g.bezierCurveTo(-s * 0.35, s * 0.75, -s * 1.08, s * 0.55, -s * 0.98, -s * 0.15);
  g.bezierCurveTo(-s * 0.9, -s * 0.75, -s * 0.35, -s * 1.02, 0, -s);
  g.bezierCurveTo(s * 0.35, -s * 1.02, s * 0.9, -s * 0.75, s * 0.98, -s * 0.15);
  g.bezierCurveTo(s * 1.08, s * 0.55, s * 0.35, s * 0.75, 0, s * 0.55); g.fill();
  g.globalCompositeOperation = "destination-out"; g.lineCap = "round";
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 6; i++) {
    const yv = s * (0.42 - i * 0.24), inner = s * (0.3 + (i % 2) * 0.12);
    g.lineWidth = s * 0.06; g.beginPath(); g.moveTo(side * inner, yv); g.lineTo(side * s * 1.25, yv - s * 0.42); g.stroke();
    if (i > 0 && i < 5) ell(g, side * s * 0.17, yv - s * 0.1, s * 0.045, s * 0.07, side * 0.4);
  }
  g.globalCompositeOperation = "source-over"; g.restore();
}
function palmFrond(g, x, y, len, ang, bend, c, seed) {
  const r = rng(seed), sway = Math.sin(c.t * 0.45 + seed * 0.7) * 0.05;
  ang += sway;
  const p0 = [x, y], p2 = [x + Math.cos(ang) * len, y + Math.sin(ang) * len];
  const p1 = [x + Math.cos(ang - bend) * len * 0.55, y + Math.sin(ang - bend) * len * 0.55];
  g.lineCap = "round"; stem(g, p0, p1, p2, len * 0.025, len * 0.006);
  const n = 26;
  for (let i = 2; i < n; i++) {
    const t = i / n, [px, py, dx, dy] = curvePoint(p0, p1, p2, t), base = Math.atan2(dy, dx);
    const l = len * 0.36 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.1)), 0.6) * (0.85 + r() * 0.3);
    const flut = Math.sin(c.t * 1.1 + i) * 0.05;
    for (const side of [-1, 1]) leafBlade(g, px, py, l, len * 0.018, base + side * lerp(1.05, 0.45, t) + flut);
  }
}
function palmTree(g, x, y, height, lean, c, seed) {
  const top = [x + lean * height, y - height];
  g.lineCap = "round"; stem(g, [x, y], [x + lean * height * 0.2, y - height * 0.5], top, height * 0.05, height * 0.035);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.42 + Math.sin(c.t * 0.4 + i) * 0.03;
    palmFrond(g, top[0], top[1], height * 0.55, a, (i < 4 ? -0.5 : 0.5), c, seed + i);
  }
}
function windowFrame(g, w, h, cols, rows, bar) {  // cut mullions out of a filled rectangle
  g.globalCompositeOperation = "destination-out";
  for (let i = 1; i < cols; i++) g.fillRect(i * w / cols - bar / 2, 0, bar, h);
  for (let j = 1; j < rows; j++) g.fillRect(0, j * h / rows - bar / 2, w, bar);
  g.globalCompositeOperation = "source-over";
}
function rainbow(g, x0, y0, x1, y1, alpha, c) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  const cols = [[1, 0.15, 0.1], [1, 0.55, 0.1], [1, 0.95, 0.25], [0.3, 1, 0.35], [0.2, 0.7, 1], [0.45, 0.3, 1]];
  gr.addColorStop(0, "rgba(0,0,0,0)");
  cols.forEach((col, i) => gr.addColorStop(0.1 + i * 0.16, c.tint(col, alpha)));
  gr.addColorStop(1, "rgba(0,0,0,0)");
  return gr;
}

// ---------- layouts ----------
// Most windows face so that the patch drifts right to left through the day (render.js defaults). These face the other way.
const L2R = { x0: 0.2, x1: 0.56, xc: 0, shy0: 0.32, shy1: 0.0, gx: null, s0: 0.5, s1: 1.75, sp: 1.6 };
function bottle(g, cx, base, s, outline) {   // a small bottle standing on a line, s = body width
  g.beginPath();
  g.moveTo(cx - s / 2, base); g.lineTo(cx - s / 2, base - s * 0.9); g.quadraticCurveTo(cx - s / 2, base - s * 1.25, cx - s * 0.16, base - s * 1.35);
  g.lineTo(cx - s * 0.16, base - s * 1.8); g.lineTo(cx + s * 0.16, base - s * 1.8); g.lineTo(cx + s * 0.16, base - s * 1.35);
  g.quadraticCurveTo(cx + s / 2, base - s * 1.25, cx + s / 2, base - s * 0.9); g.lineTo(cx + s / 2, base); g.closePath();
  if (outline) g.stroke(); else g.fill();
}
function vase(g, cx, base, s) {   // a round-bellied vase, s = belly width
  g.beginPath(); g.ellipse(cx, base - s * 0.45, s * 0.5, s * 0.45, 0, 0, TAU); g.fill();
  g.fillRect(cx - s * 0.13, base - s * 1.15, s * 0.26, s * 0.5);
}
function mug(g, x, y, s) {   // a small cup on the sill
  g.fillRect(x, y, s, s * 0.9);
  g.lineWidth = s * 0.16; g.beginPath(); g.arc(x + s * 1.05, y + s * 0.42, s * 0.24, -Math.PI / 2, Math.PI / 2); g.stroke();
}

// ---------- the scenes ----------
export const SCENES = [
  {
    id: "olive", name: "Olive", tagline: "Cross window, olive branch", night: "moon", aspect: 0.78, albedo: [0.67, 0.64, 0.6],
    layout: L2R, blurA: 0.01, blurB: 0.008, shadowDepth: 0.85,
    aperture(g, w, h, c) { g.fillStyle = c.tint([1, 1, 1]); g.fillRect(0, 0, w, h); windowFrame(g, w, h, 2, 2, w * 0.035); },
    occluder(g, w, h, c) {
      g.fillStyle = g.strokeStyle = "#000"; g.lineCap = "round";
      oliveBranch(g, w, h, c, 3, [1.04 * w, -0.02 * h], [0.84 * w, 0.06 * h], [0.56 * w, 0.24 * h], h * 0.1);
      oliveBranch(g, w, h, c, 9, [1.04 * w, 0.04 * h], [0.92 * w, 0.18 * h], [0.72 * w, 0.36 * h], h * 0.08);
      mug(g, 0.43 * w, 0.84 * h, 0.13 * w);
    },
  },
  {
    id: "blinds", name: "Blinds", tagline: "Venetian blinds, monstera", aspect: 0.8, albedo: [0.64, 0.56, 0.47],
    blurA: 0.008, blurB: 0.01, shadowDepth: 0.66,
    aperture(g, w, h, c) {
      g.fillStyle = c.tint([1, 1, 1]); g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "destination-out";
      const n = 24, pitch = h / n;
      for (let i = 0; i < n; i++) g.fillRect(0, i * pitch + pitch * 0.4, w, pitch * 0.24);
      g.globalCompositeOperation = "source-over";
    },
    occluder(g, w, h, c) {   // a monstera in a pot below the window, its leaves between the blinds and the wall
      g.fillStyle = g.strokeStyle = "#000"; g.lineCap = "round";
      const s1 = Math.sin(c.t * 0.5) * 0.025, s2 = Math.sin(c.t * 0.43 + 2) * 0.025;
      g.lineWidth = h * 0.008;
      const base = [0.12 * w, 1.12 * h];
      const leaves = [[0.34, 0.3, 0.15, -0.45 + s1], [0.68, 0.5, 0.19, 0.55 + s2], [0.16, 0.68, 0.12, -1.0 + s1], [0.46, 0.84, 0.13, 0.3 + s2]];
      for (const [x, y, sz, a] of leaves) {
        g.beginPath(); g.moveTo(base[0], base[1]); g.quadraticCurveTo(lerp(base[0], x * w, 0.2), lerp(base[1], y * h, 0.65), x * w - Math.sin(a) * sz * h * 0.5, y * h + Math.cos(a) * sz * h * 0.55); g.stroke();
        monstera(g, x * w, y * h, h * sz, a, c);
      }
    },
  },
  {
    id: "prism", name: "Prism", tagline: "A prism's spectrum", night: "moon", aspect: 0.82, albedo: [0.68, 0.63, 0.59],
    layout: L2R, blurA: 0.01, blurB: 0.006, shadowDepth: 0.85,
    aperture(g, w, h, c) { g.fillStyle = c.tint([1, 1, 1]); g.fillRect(0, 0, w, h); },
    occluder(g, w, h, c) {   // the glass prism on its thread, hanging in the window
      const sw = Math.sin(c.t * 0.35) * 0.02 * w;
      g.strokeStyle = "#000"; g.lineCap = "round"; g.lineWidth = h * 0.022;
      g.beginPath(); g.moveTo(0.3 * w + sw, 0.32 * h); g.bezierCurveTo(0.42 * w + sw, 0.48 * h, 0.5 * w + sw, 0.62 * h, 0.74 * w + sw, 0.8 * h); g.stroke();
    },
    extra(g, P, c) {   // the spectrum, thrown down and to the side of the window
      const wob = Math.sin(c.t * 0.35) * P.ph * 0.01;
      const x = P.x - P.pw * 0.5 - P.ph * (0.22 + 0.16 * P.u) + wob, y = P.y + P.ph * (0.2 + 0.16 * P.u);
      const rw = P.ph * 0.095, rh = P.ph * 0.2;
      g.save(); g.translate(x, y); g.rotate(-0.25); g.filter = `blur(${(P.ph * 0.012).toFixed(1)}px)`;
      const gr = g.createLinearGradient(-rw, 0, rw, 0);
      [[0, [0.85, 0.85, 1], 0.5], [0.2, [0.35, 0.45, 1], 0.9], [0.42, [0.3, 1, 0.55], 0.9], [0.6, [1, 0.95, 0.3], 0.95], [0.8, [1, 0.5, 0.15], 0.9], [1, [1, 0.15, 0.1], 0]]
        .forEach(([o, col, a]) => gr.addColorStop(o, c.tint(col, a)));
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, rw, rh, 0, 0, TAU); g.fill();
      g.restore();
    },
  },
  {
    id: "suncatcher", name: "Suncatcher", tagline: "Crystal rainbows", night: "moon", aspect: 0.74, albedo: [0.68, 0.65, 0.62],
    blurA: 0.009, blurB: 0.006, shadowDepth: 0.8,
    aperture(g, w, h, c) { g.fillStyle = c.tint([1, 1, 1]); g.fillRect(0, 0, w, h); windowFrame(g, w, h, 2, 2, w * 0.035); },
    occluder(g, w, h, c) {   // the crystal's thread from the top of the window
      g.fillStyle = g.strokeStyle = "#000"; g.lineWidth = w * 0.012;
      const sw = Math.sin(c.t * 0.3) * w * 0.01;
      g.beginPath(); g.moveTo(0.5 * w, 0); g.lineTo(0.5 * w + sw, 0.2 * h); g.stroke();
      ell(g, 0.5 * w + sw, 0.22 * h, w * 0.025, h * 0.03, 0);
    },
    extra(g, P, c, W, H) {   // the crystal's rainbows, scattered over the wall around the window and turning slowly
      const r = rng(77), spin = c.t * 0.05;
      for (let i = 0; i < 34; i++) {
        const ax = r(), ay = r(), drift = Math.sin(spin + i * 1.3) * 0.015;
        const x = P.x + (ax - 0.55) * Math.max(P.pw * 2.2, P.ph * 1.6) + drift * W, y = P.y - P.ph * 0.55 + ay * P.ph * 0.9 + Math.cos(spin + i) * 0.01 * H;
        const s = P.ph * (0.012 + r() * 0.016), rot = r() * TAU + c.t * 0.15;
        const flick = 0.45 + 0.55 * Math.max(0, Math.sin(c.t * (0.4 + r() * 0.6) + i * 2));
        g.save(); g.translate(x, y); g.rotate(rot); g.filter = `blur(${(s * 0.25).toFixed(1)}px)`;
        g.fillStyle = rainbow(g, -s * 1.8, 0, s * 1.8, 0, 0.85 * flick, c);
        g.beginPath(); g.ellipse(0, 0, s * 1.8, s * 0.6, 0, 0, TAU); g.fill(); g.restore();
      }
    },
  },
  {
    id: "arch", name: "Arch", tagline: "Arched window, palm", aspect: 0.7, albedo: [0.62, 0.46, 0.37], layout: { yLo: 0.45, yHi: 0.64 },
    blurA: 0.009, blurB: 0.012, shadowDepth: 0.75,
    aperture(g, w, h, c) {
      g.fillStyle = c.tint([1, 1, 1]); g.beginPath();
      g.moveTo(0, h); g.lineTo(0, w / 2); g.arc(w / 2, w / 2, w / 2, Math.PI, 0); g.lineTo(w, h); g.closePath(); g.fill();
      g.globalCompositeOperation = "destination-out";
      g.fillRect(w / 2 - w * 0.022, w * 0.5, w * 0.044, h); g.fillRect(0, h * 0.8, w, w * 0.04);
      g.globalCompositeOperation = "source-over";
      // an amber glass bottle on the sill throws a warm little light of its own
      g.fillStyle = c.tint([1, 0.72, 0.32]); bottle(g, w * 0.5, h * 0.8, w * 0.1);
    },
    occluder(g, w, h, c) {
      g.fillStyle = g.strokeStyle = "#000";
      palmFrond(g, -0.15 * w, 0.05 * h, h * 0.6, 0.35, 0.4, c, 5);
      palmFrond(g, -0.1 * w, 0.25 * h, h * 0.45, 0.05, 0.3, c, 11);
      g.lineWidth = w * 0.012; bottle(g, w * 0.5, h * 0.8, w * 0.1, true);
    },
  },
  {
    id: "komorebi", name: "Komorebi", tagline: "Sun through leaves", night: "moon", aspect: 1.9, albedo: [0.74, 0.72, 0.71], power: 0.9,
    shade(g, W, H) {   // the canopy's shadow lies over the wall in broad, soft masses
      const r = rng(8);
      g.globalCompositeOperation = "source-over";
      for (let i = 0; i < 7; i++) {
        const x = W * (0.1 + r() * 0.9), y = H * (r() * 1.1), rr = H * (0.25 + r() * 0.3);
        const gr = g.createRadialGradient(x, y, 0, x, y, rr);
        gr.addColorStop(0, "rgba(20,24,30,0.22)"); gr.addColorStop(1, "rgba(20,24,30,0)");
        g.fillStyle = gr; g.save(); g.translate(x, y); g.rotate(-0.6); g.scale(1.8, 0.7); g.translate(-x, -y); g.fillRect(x - rr, y - rr, rr * 2, rr * 2); g.restore();
      }
    },
    // the tree is outside and far away: its light covers the whole wall in soft, overlapping discs (images of the sun)
    layout: { x0: 0.52, x1: 0.48, xc: 0, yLo: 0.68, yHi: 0.68, yU: 0, h0: 1.2, h1: 1.2, hm: 0, s0: 1.02, s1: 1.02, sp: 1, shy0: 0, shy1: 0, gx: 0.5, gh: 0.9, gs: 1 },
    blurA: 0.012, blurB: 0.05, shadowDepth: 0.55, bounce: 0.1, scatter: 0.04, glowPower: 0.6, lampPower: 0.3,
    aperture(g, w, h, c) {
      const r = rng(21);
      for (let i = 0; i < 130; i++) {
        let x = r() * w, y = r() * h;
        // the canopy is denser in places: fewer discs get through there
        const dense = Math.sin(x / w * 5.3 + 1.7) * Math.cos(y / h * 3.1 + 0.4) + 0.6 * Math.sin((x - y) / w * 3.1 + 2);
        if (dense > 0.55 && r() < 0.8) continue;
        const ph = r() * TAU, sway = Math.sin(c.t * 0.5 + ph + x / w * 2.4) * h * 0.012;
        x += sway; y += Math.cos(c.t * 0.42 + ph) * h * 0.006;
        const rad = h * (0.04 + r() * 0.045), a = 0.78 + 0.22 * Math.sin(c.t * (0.3 + r() * 0.5) + ph);
        g.save(); g.translate(x, y); g.scale(2, 1); g.rotate(-0.12);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
        gr.addColorStop(0, c.tint([1, 0.96, 0.84], a)); gr.addColorStop(0.7, c.tint([1, 0.96, 0.84], a * 0.95)); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.fill(); g.restore();
      }
    },
    occluder(g, w, h, c) {   // a bough across the light
      g.strokeStyle = "#000"; g.lineCap = "round";
      const s = Math.sin(c.t * 0.3) * 0.015 * h;
      stem(g, [-0.05 * w, 0.2 * h], [0.12 * w + s, 0.5 * h], [0.2 * w, 1.05 * h + s], h * 0.06, h * 0.035);
    },
  },
  {
    id: "tidal", name: "Tidal", tagline: "Pool light", night: "moon", aspect: 3.4, albedo: [0.86, 0.84, 0.82], power: 0.55, neutral: 0.75, dayFloor: 0.82,
    // light bouncing off a pool outside: a moving net of caustics over the lower wall, finer toward the horizon line
    layout: { x0: 0.5, x1: 0.5, xc: 0, yLo: 0.74, yHi: 0.74, yU: 0, h0: 0.6, h1: 0.6, hm: 0, s0: 1, s1: 1, sp: 1, shy0: 0, shy1: 0, gx: 0.5, gy: 0.32, gh: 0.6, gs: 2.6 },
    blurA: 0.004, bounce: 0.12, scatter: 0.06, glowPower: 1.6, lampPower: 0,
    aperture(g, w, h, c) {
      const cw = 340, ch = Math.round(cw / 3.4), cv = scratch("tidal", cw, ch), x = cv.getContext("2d");
      const img = x.createImageData(cw, ch), d = img.data, L = c.light, t = c.t * 0.3 + 23;
      for (let j = 0; j < ch; j++) {
        const v0 = j / ch, z = 1 / (0.18 + v0 * 0.82);          // perspective: rows near the top are far away
        const fade = Math.min(1, v0 * 3.2);
        for (let i = 0; i < cw; i++) {
          const px = (i / cw - 0.5) * z * 13 - 250, py = z * 6 - 250;
          let ix = px, iy = py, col = 1;
          for (let n = 0; n < 4; n++) {
            const tt = t * (1 - 3.5 / (n + 1));
            const nx = px + Math.cos(tt - ix) + Math.sin(tt + iy), ny = py + Math.sin(tt - iy) + Math.cos(tt + ix);
            ix = nx; iy = ny;
            col += 1 / Math.hypot(px / (Math.sin(ix + tt) / 0.005), py / (Math.cos(iy + tt) / 0.005));
          }
          col /= 4; col = 1.17 - Math.pow(col, 1.4);
          const v = Math.min(1, Math.pow(Math.abs(col), 7) * 1.1 + 0.28) * fade;
          const k = (j * cw + i) * 4;
          d[k] = 255 * L[0]; d[k + 1] = 255 * L[1]; d[k + 2] = 255 * L[2]; d[k + 3] = 255 * v;
        }
      }
      x.putImageData(img, 0, 0);
      g.imageSmoothingQuality = "high"; g.drawImage(cv, 0, 0, w, h);
    },
  },
  {
    id: "rainlight", name: "Rainlight", tagline: "Rain on the pane", night: "moon", aspect: 0.8, albedo: [0.43, 0.49, 0.6], neutral: 0.8, patchTint: 0, power: 0.92,
    blurA: 0.006, blurB: 0.004, shadowDepth: 0.6, lampPower: 0.5,
    aperture(g, w, h, c) {
      g.fillStyle = c.tint([1, 0.94, 0.8]); g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "destination-out";
      g.fillRect(0, h * 0.44, w, h * 0.022); g.fillRect(w * 0.9, h * 0.44, w * 0.06, h * 0.04);   // transom and its latch
      // the wet pane: every drop is a tiny lens, a dark rim with a bright fleck
      const sp = speckle(), drift = (c.t * 0.004) % 1;
      g.globalAlpha = 0.5; g.fillStyle = g.createPattern(sp.dark, "repeat");
      g.save(); g.scale(w / 220, w / 220); g.translate(0, drift * 256); g.fillRect(0, -256, 256 * 3, 256 * 6); g.restore();
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 0.9; g.fillStyle = g.createPattern(sp.light, "repeat");
      g.save(); g.scale(w / 220, w / 220); g.translate(0, drift * 256); g.globalCompositeOperation = "source-atop"; g.fillRect(0, -256, 256 * 3, 256 * 6); g.restore();
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    },
    occluder(g, w, h, c) {   // a few big drops running down the glass
      const r = rng(5); g.fillStyle = "#000";
      for (let i = 0; i < 7; i++) {
        const x = r() * w, spd = 0.02 + r() * 0.04, y = ((r() + c.t * spd) % 1.2 - 0.1) * h, s = h * 0.008;
        g.globalAlpha = 0.5; ell(g, x, y, s, s * 1.3, 0);
      }
      g.globalAlpha = 1;
    },
  },
  {
    id: "copper", name: "Copper", tagline: "Copper bowl reflection", night: "moon", aspect: 4.6, albedo: [0.93, 0.89, 0.87], power: 0.8, neutral: 0.7, dayFloor: 0.8,
    shade(g, W, H) {   // the bowl's own shadow, a soft low mound below the light
      const gr = g.createRadialGradient(W * 0.42, H * 1.05, 0, W * 0.42, H * 1.05, H * 0.42);
      gr.addColorStop(0, "rgba(0,0,0,0.14)"); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.globalCompositeOperation = "source-over"; g.fillStyle = gr; g.fillRect(0, 0, W, H);
    },
    // water in a hammered copper bowl on the sill throws a shimmering band of bright threads up onto the wall
    layout: { x0: 0.32, x1: 0.58, xc: 0, yLo: 0.29, yHi: 0.31, yU: 0, yLin: 0.21, h0: 0.32, h1: 0.32, hm: 0, s0: 1, s1: 1, sp: 1, shy0: -0.12, shy1: -0.12, gx: 0.42, gy: 0.5, gh: 0.6, gs: 0.5 },
    blurA: 0.03, bounce: 0.3, scatter: 0.1, glowPower: 1.2, lampPower: 0,
    aperture(g, w, h, c) {
      const r = rng(31), t = c.t * 0.5;
      // a soft warm haze first, then the threads
      const hz = g.createRadialGradient(w * 0.45, h * 0.55, 0, w * 0.45, h * 0.55, w * 0.45);
      hz.addColorStop(0, c.tint([1, 0.92, 0.8], 0.35)); hz.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = hz; g.save(); g.scale(1, h / w * 2.2); g.fillRect(0, 0, w, w); g.restore();
      g.lineCap = "round"; g.strokeStyle = c.tint([1, 0.95, 0.85], 0.95);
      for (let i = 0; i < 36; i++) {
        const y0 = h * (0.12 + r() * 0.76), x0 = w * (r() * 0.75), len = w * (0.12 + r() * 0.3), ph = r() * TAU;
        g.lineWidth = h * (0.008 + r() * 0.014); g.globalAlpha = 0.5 + 0.5 * Math.max(0, Math.sin(t * (0.6 + r()) + ph));
        g.beginPath(); g.moveTo(x0, y0);
        const n = 5;
        for (let k = 1; k <= n; k++) {
          const xx = x0 + len * k / n, yy = y0 + Math.sin(k * 1.7 + ph + t) * h * 0.06 + (r() - 0.5) * h * 0.05 - len * 0.12 * k / n;
          g.quadraticCurveTo(xx - len / n / 2, yy + Math.cos(k + t + ph) * h * 0.05, xx, yy);
        }
        g.stroke();
      }
      g.globalAlpha = 1;
      softEdges(g, w, h, 0.18);
    },
  },
  {
    id: "opaline", name: "Opaline", tagline: "Stained glass", night: "moon", aspect: 0.78, albedo: [0.68, 0.65, 0.61],
    layout: Object.assign({}, L2R, { x0: 0.16, x1: 0.55, h0: 0.8, h1: 0.72, s0: 0.7, s1: 1.9, shy0: 0.5, shy1: 0.08 }), blurA: 0.024, power: 0.95,
    aperture(g, w, h, c) {   // big leaded panes of pale opal glass: milk white, butter yellow, sky blue
      const cols = 3, rows = 4, lead = w * 0.03;
      const W = [1, 1, 0.98], Y = [1, 0.88, 0.5], B = [0.62, 0.78, 1], Y2 = [1, 0.93, 0.66];
      const grid = [[B, W, Y2], [Y, W, W], [W, Y, B], [Y2, W, Y]];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { g.fillStyle = c.tint(grid[j][i], 0.95); g.fillRect(i * w / cols, j * h / rows, w / cols, h / rows); }
      windowFrame(g, w, h, cols, rows, lead);
    },
  },
  {
    id: "jali", name: "Jali", tagline: "Carved stone lattice", aspect: 0.95, albedo: [0.66, 0.52, 0.46],
    layout: Object.assign({}, L2R, { x0: 0.24, x1: 0.56, h0: 0.82, h1: 0.74, s0: 0.62, s1: 1.4, shy0: 0.42, shy1: 0.1 }), blurA: 0.012,
    aperture(g, w, h, c) {   // a stone screen pierced with rows of rounded six-point stars
      g.fillStyle = c.tint([1, 1, 1]);
      const cols = 7, s = w / cols, rows = Math.ceil(h / (s * 0.86)) + 1;
      for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
        const x = (i + 0.5 + (j % 2) * 0.5) * s, y = (j + 0.5) * s * 0.86;
        g.save(); g.translate(x, y); g.beginPath();
        for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, rr = s * (k % 2 ? 0.3 : 0.42); g.lineTo(Math.cos(a) * rr * 1.08, Math.sin(a) * rr * 0.92); }
        g.closePath(); g.fill(); g.restore();
      }
    },
  },
  {
    id: "shoji", name: "Shoji", tagline: "Paper screen", night: "moon", aspect: 0.95, albedo: [0.63, 0.5, 0.4],
    layout: Object.assign({}, L2R, { x0: 0.2, x1: 0.48, h0: 0.82, h1: 0.74, s0: 0.5, s1: 1.45 }), blurA: 0.014, blurB: 0.01, power: 0.9, shadowDepth: 0.8,
    aperture(g, w, h, c) {   // rice paper glows warm; the kumiko lattice shows as soft darker lines
      g.fillStyle = c.tint([1, 0.96, 0.86]); g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "destination-out"; g.globalAlpha = 0.55;
      const bar = w * 0.014;
      for (const x of [0.25, 0.75]) g.fillRect(x * w - bar / 2, 0, bar, h);
      for (let j = 1; j < 6; j++) g.fillRect(0, j * h / 6 - bar / 2, w, bar);
      g.globalAlpha = 1; g.fillRect(w / 2 - bar * 1.6, 0, bar * 3.2, h);
      g.globalCompositeOperation = "source-over";
    },
    occluder(g, w, h, c) { g.fillStyle = "#000"; vase(g, w * 0.12, h * 0.98, w * 0.11); },
  },
  {
    id: "glassblock", name: "Glassblock", tagline: "Glass block wall", aspect: 1.15, albedo: [0.64, 0.62, 0.59],
    layout: Object.assign({}, L2R, { x0: 0.3, x1: 0.56, h0: 0.62, h1: 0.6, s0: 0.85, s1: 1.7, yLo: 0.4, yHi: 0.6, shy0: 0.52, shy1: 0.14 }), blurA: 0.01, power: 0.8,
    aperture(g, w, h, c) {   // each block is rippled glass: a bright, wavy, uneven square
      const cols = 6, rows = 5, bw = w / cols, bh = h / rows, gap = w * 0.02, r = rng(51);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = i * bw + gap / 2, y = j * bh + gap / 2, ww = bw - gap, hh = bh - gap;
        g.fillStyle = c.tint([1, 1, 1], 0.5); g.fillRect(x, y, ww, hh);
        g.save(); g.beginPath(); g.rect(x, y, ww, hh); g.clip();
        g.strokeStyle = c.tint([1, 1, 1], 0.95); g.lineCap = "round";
        for (let k = 0; k < 7; k++) {
          const yy = y + hh * (k + 0.5) / 7, ph = r() * TAU;
          g.lineWidth = hh * (0.05 + r() * 0.06); g.beginPath(); g.moveTo(x, yy);
          for (let q = 1; q <= 6; q++) g.lineTo(x + ww * q / 6, yy + Math.sin(q * 1.9 + ph + c.t * 0.05) * hh * 0.07);
          g.stroke();
        }
        g.restore();
      }
    },
  },
  {
    id: "porthole", name: "Porthole", tagline: "Round window, palm", night: "moon", aspect: 1.1, albedo: [0.95, 0.77, 0.99], neutral: 0.5, glass: [1, 0.88, 0.58], power: 0.85,
    layout: Object.assign({}, L2R, { x0: 0.28, x1: 0.6, h0: 0.62, h1: 0.5, s0: 0.9, s1: 1.7, shy0: 0.3, shy1: 0.08 }), blurA: 0.012, blurB: 0.008, shadowDepth: 0.7,
    aperture(g, w, h, c) {   // amber glass: the light comes through golden
      g.fillStyle = c.tint([1, 0.64, 0.4]); g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.49, h * 0.49, 0, 0, TAU); g.fill();
      g.globalCompositeOperation = "destination-out"; g.fillRect(w / 2 - w * 0.008, 0, w * 0.016, h); g.fillRect(0, h * 0.45, w, w * 0.014); g.globalCompositeOperation = "source-over";
    },
    occluder(g, w, h, c) { g.fillStyle = g.strokeStyle = "#000"; palmFrond(g, 1.08 * w, 1.0 * h, h * 0.85, -2.6, -0.35, c, 8); palmFrond(g, 1.1 * w, 0.8 * h, h * 0.6, -2.9, -0.3, c, 13); },
  },
  {
    id: "ribbon", name: "Ribbon", tagline: "Ribbon window, palms", night: "moon", aspect: 4.2, albedo: [0.83, 0.9, 0.89], neutral: 0.6,
    layout: Object.assign({}, L2R, { x0: 0.34, x1: 0.62, h0: 0.17, h1: 0.17, hm: 0.01, s0: 1.45, s1: 2.25, yLo: 0.22, yHi: 0.27, yU: 0, shy0: 0.06, shy1: -0.02, gy: 0.3, gh: 0.2 }),
    blurA: 0.02, blurB: 0.03, shadowDepth: 0.6,
    aperture(g, w, h, c) { g.fillStyle = c.tint([1, 1, 1]); g.fillRect(0, 0, w, h); windowFrame(g, w, h, 3, 1, h * 0.05); },
    occluder(g, w, h, c) {   // palm fronds outside, hanging into the right of the window
      g.fillStyle = g.strokeStyle = "#000";
      palmFrond(g, 0.98 * w, -0.9 * h, h * 3.4, 2.15, 0.35, c, 3);
      palmFrond(g, 0.7 * w, -1.1 * h, h * 3.0, 1.75, -0.3, c, 17);
      palmFrond(g, 1.08 * w, -0.5 * h, h * 2.6, 2.6, 0.3, c, 23);
      palmFrond(g, 0.82 * w, -1.0 * h, h * 2.8, 1.95, 0.2, c, 29);
    },
  },
  {
    id: "shutters", name: "Shutters", tagline: "Louvred shutters", aspect: 0.86, albedo: [0.81, 0.62, 0.31], patchTint: 0.9,
    layout: { s0: 0.62, s1: 1.6 }, blurA: 0.008,
    aperture(g, w, h, c) {   // two louvred shutters, slats tilted so most of the light gets through
      g.fillStyle = c.tint([1, 1, 1]);
      const n = 12, pitch = h / n, mid = w * 0.035, edge = w * 0.03;
      for (const [x0, x1] of [[edge, w / 2 - mid], [w / 2 + mid, w - edge]]) {
        for (let i = 0; i < n; i++) g.fillRect(x0, i * pitch + pitch * 0.22, x1 - x0, pitch * 0.62);
      }
    },
  },
];

export const SCENE_BY_ID = Object.fromEntries(SCENES.map(s => [s.id, s]));

const scratches = {};
function scratch(key, w, h) {
  let c = scratches[key];
  if (!c) { c = scratches[key] = document.createElement("canvas"); }
  if (c.width !== w) c.width = w; if (c.height !== h) c.height = h;
  return c;
}
let speckles = null;
function speckle() {   // rain on glass, as two tiles: dark drop rims and their bright centres
  if (speckles) return speckles;
  const mk = () => { const c = document.createElement("canvas"); c.width = c.height = 256; return c; };
  const dark = mk(), light = mk(), gd = dark.getContext("2d"), gl = light.getContext("2d"), r = rng(404);
  gd.fillStyle = "#000"; gl.fillStyle = "#fff";
  for (let i = 0; i < 6000; i++) {
    const x = r() * 256, y = r() * 256, s = 0.4 + r() * r() * 1.6;
    gd.globalAlpha = 0.25 + r() * 0.4; gd.beginPath(); gd.ellipse(x, y, s, s * 1.15, 0, 0, TAU); gd.fill();
    if (r() < 0.5) { gl.globalAlpha = 0.6; gl.beginPath(); gl.ellipse(x + s * 0.3, y + s * 0.4, s * 0.45, s * 0.35, 0, 0, TAU); gl.fill(); }
  }
  return (speckles = { dark, light });
}
function softEdges(g, w, h, f) {  // fade the light out toward the edges of the gobo
  g.globalCompositeOperation = "destination-in";
  const gx = g.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, "rgba(0,0,0,0)"); gx.addColorStop(f, "#000"); gx.addColorStop(1 - f, "#000"); gx.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gx; g.fillRect(0, 0, w, h);
  const gy = g.createLinearGradient(0, 0, 0, h);
  gy.addColorStop(0, "rgba(0,0,0,0)"); gy.addColorStop(f, "#000"); gy.addColorStop(1 - f, "#000"); gy.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gy; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "source-over";
}
