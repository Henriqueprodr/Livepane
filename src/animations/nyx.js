// Nyx: a pixel-art night sky (480x270 art pixels) behind a fine black grid, from the T3 Code skin "Nyx" (t3skins.dev).
// As in the skin it covers the screen anchored to the bottom right, never narrower than 1920px. The picture and grid are drawn
// once; each frame only redraws the few cells that hold stars, dimming them in and out (the Twinkle option).
import { NYX_PNG } from "./nyx-art.js";

const AW = 480, AH = 270;

function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

/** Isolated bright pixels in the art: the stars. */
function findStars(img) {
  const c = document.createElement("canvas"); c.width = AW; c.height = AH;
  const x = c.getContext("2d"); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, AW, AH).data, lum = (i, j) => { const k = (j * AW + i) * 4; return d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11; };
  const out = [];
  for (let j = 1; j < AH - 1; j++) for (let i = 1; i < AW - 1; i++) {
    const v = lum(i, j); if (v < 120) continue;
    const around = (lum(i - 1, j) + lum(i + 1, j) + lum(i, j - 1) + lum(i, j + 1)) / 4;
    if (v - around > 55) out.push({ i, j, v });
  }
  // keep a spread of them, the brightest first, and give each its own rhythm
  out.sort((a, b) => b.v - a.v);
  let n = 0;
  return out.slice(0, 90).map(s => Object.assign(s, { period: 2.2 + ((s.i * 7 + s.j * 13) % 37) / 10, phase: ((s.i * 31 + s.j * 17) % 100) / 100 * 6.283, deep: (n++ % 3) === 0 }));
}

export const NYX = {
  pixel: true,
  async setup(ctx, W, H, opts) {
    const img = await loadImage(NYX_PNG);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1920 * dpr, W, H * 16 / 9), d = w / AW, h = AH * d;
    const ox = W - w, oy = H - h;
    const base = document.createElement("canvas"); base.width = W; base.height = H;
    const b = base.getContext("2d");
    b.fillStyle = "#000"; b.fillRect(0, 0, W, H);
    b.imageSmoothingEnabled = false;
    b.drawImage(img, ox, oy, w, h);
    // the skin's grid: a 1px black line at the start of every art pixel, counted from the bottom right
    const line = Math.max(1, Math.round(dpr));
    b.fillStyle = "#000";
    for (let x = W; x > 0; x -= d) b.fillRect(Math.round(x - d), 0, line, H);
    for (let y = H; y > 0; y -= d) b.fillRect(0, Math.round(y - d), W, line);
    const stars = opts.twinkle === false ? [] : findStars(img).filter(s => ox + s.i * d >= -d && oy + s.j * d >= -d);
    return { base, stars, d, ox, oy, drawn: false };
  },
  draw(s, ctx, t) {
    if (!s.drawn) { ctx.drawImage(s.base, 0, 0); s.drawn = true; }
    const { d } = s;
    for (const st of s.stars) {
      const x = Math.floor(s.ox + st.i * d), y = Math.floor(s.oy + st.j * d), w = Math.ceil(d) + 1;
      ctx.drawImage(s.base, x, y, w, w, x, y, w, w);
      const k = 0.5 + 0.5 * Math.sin(t * 6.283 / st.period + st.phase);   // 1 = full brightness
      const dim = (st.deep ? 0.85 : 0.6) * (1 - k) ** 2;
      if (dim > 0.02) { ctx.fillStyle = `rgba(0,0,0,${dim.toFixed(3)})`; ctx.fillRect(x, y, w, w); }
    }
  },
};
