// Lighthouse: a night seascape made only of monospace characters. Stars twinkle, a crescent moon throws a shimmering path on
// the water, three bands of waves roll in at different speeds, a lighthouse on the cliff sweeps its beam across sky and sea, and
// a small sailboat drifts past. Original to Livepane.
//
// The picture is a grid of character cells, 58 rows tall whatever the screen (so a thumbnail is the same scene, only smaller).
// Everything that never moves (sky, moon, cliff, lighthouse) is drawn once; each frame copies that and draws the moving cells
// from a cache of pre-rendered glyphs, so a frame is a few thousand small image copies.

const ROWS = 58, ASPECT = 0.6;   // cell width = height x ASPECT (a monospace character)
const FONT = `"SF Mono", Menlo, Monaco, "Courier New", monospace`;

// colours
const SKY_TOP = "#060914", SKY_LOW = "#141a36";
const STAR = ["#3c4470", "#7f88bd", "#c9cff5", "#ffffff"];
const MOON = ["#5d5844", "#a69d7a", "#e9dfb8", "#fff6d6"];
const SEA = ["#0f1830", "#17284a", "#22406b", "#335f92", "#4f86ba", "#8dbbe3"];
const GLOW = ["#3a2c22", "#6b4a26", "#a8702e", "#e0a045", "#ffd27a", "#fff1c4"];
const ROCK = ["#161a2c", "#222841", "#323a5a"];
const TOWER = { w: "#e6e1d3", r: "#c2473d", d: "#2b2f45", l: "#fff0b8", g: "#8a8ea8" };
const BOAT = { h: "#8b6a48", s: "#d9d1bb", m: "#6e5a44", l: "#ffb85a" };

// a tiny hash for stable "random" numbers
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

function glyphCache(cw, ch) {
  const cache = new Map();
  const font = `600 ${Math.max(4, Math.round(ch * 0.9))}px ${FONT}`;
  return (c, col) => {
    const k = c + col; let g = cache.get(k);
    if (!g) {
      g = document.createElement("canvas"); g.width = Math.ceil(cw); g.height = Math.ceil(ch);
      const x = g.getContext("2d");
      x.font = font; x.fillStyle = col; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText(c, g.width / 2, g.height * 0.54);
      cache.set(k, g);
    }
    return g;
  };
}

const TOWER_ART = [   // drawn on the cliff top, its foot at the cliff; '*' is the lamp
  "   _^_   ",
  "  /___\\  ",
  "  |[*]|  ",
  " _|___|_ ",
  "  |===|  ",
  "  |   |  ",
  "  |===|  ",
  "  /   \\  ",
  "  |===|  ",
  " /     \\ ",
  " |=====| ",
  "/_______\\",
];
const BOAT_ART = [
  "    |\\    ",
  "    | \\   ",
  "    |  \\  ",
  "   *|___\\ ",
  " ___|_____",
  " \\_______/",
];

export const LIGHTHOUSE = {
  dpr: 2,
  setup(ctx, W, H, opts) {
    const ch = H / ROWS, cw = ch * ASPECT, cols = Math.ceil(W / cw);
    const glyph = glyphCache(cw, ch);
    const horizon = Math.round(ROWS * 0.6);
    const s = { W, H, ch, cw, cols, glyph, horizon, beam: opts.beam !== false };

    // where things are, in cells
    s.moon = { x: Math.round(cols * 0.2), y: Math.round(ROWS * 0.17), r: 4.6 };
    const cliffX = Math.round(cols * 0.8);
    s.cliff = cliffX;
    const cliffTop = horizon - 6;
    // the cliff's seaward edge per row (cells at or right of it are rock)
    const cliffFoot = horizon + 3;
    s.edge = y => y < cliffTop || y >= cliffFoot ? Infinity : cliffX - Math.round((y - cliffTop) * 0.9 + hash(y, 3) * 2);
    const towerX = cliffX + 4, towerTop = cliffTop - TOWER_ART.length;
    s.tower = { x: towerX, y: towerTop };
    s.lamp = { x: towerX + 4, y: towerTop + 2 };

    // stars (skipping the moon and the lighthouse)
    s.stars = [];
    for (let y = 1; y < horizon - 2; y++) for (let x = 0; x < cols; x++) {
      const r = hash(x, y); if (r > 0.028) continue;
      const dm = Math.hypot((x - s.moon.x) * ASPECT, y - s.moon.y); if (dm < s.moon.r + 2) continue;
      if (x > towerX - 2 && x < towerX + 11 && y > towerTop - 2) continue;
      if (x >= s.edge(y) - 1) continue;
      s.stars.push({ x, y, c: r < 0.004 ? "*" : r < 0.01 ? "+" : "." , p: 1.5 + hash(y, x) * 4, ph: hash(x + 7, y) * 6.283, big: r < 0.004 });
    }

    // the still layer
    const base = s.base = document.createElement("canvas"); base.width = W; base.height = H;
    const b = base.getContext("2d");
    const grad = b.createLinearGradient(0, 0, 0, horizon * ch);
    grad.addColorStop(0, SKY_TOP); grad.addColorStop(1, SKY_LOW);
    b.fillStyle = grad; b.fillRect(0, 0, W, horizon * ch);
    b.fillStyle = SEA[0]; b.fillRect(0, horizon * ch, W, H - horizon * ch);
    const put = (c, col, x, y) => { if (c !== " ") b.drawImage(glyph(c, col), x * cw, y * ch); };
    // faint haze dots near the horizon
    for (let y = horizon - 5; y < horizon; y++) for (let x = 0; x < cols; x++) if (hash(x * 3, y * 5) < 0.18) put(".", "#232a4c", x, y);
    // the moon: a lit disc with a shadow disc offset, shaded by how far in from the lit edge
    const m = s.moon;
    for (let y = Math.floor(m.y - m.r - 1); y <= m.y + m.r + 1; y++) for (let x = Math.floor(m.x - m.r / ASPECT - 2); x <= m.x + m.r / ASPECT + 2; x++) {
      const dx = (x - m.x) * ASPECT, dy = y - m.y, d = Math.hypot(dx, dy);
      if (d > m.r) { if (d < m.r + 1.4 && hash(x, y + 99) < 0.5) put(".", MOON[0], x, y); continue; }
      const shade = Math.hypot(dx + 2.4, dy + 0.8);   // the dark side
      if (shade < m.r * 0.95) { if (d > m.r - 0.8) put(".", MOON[0], x, y); continue; }
      const k = Math.min(1, (shade - m.r * 0.95) / 2.2);
      put(k > 0.75 ? "@" : k > 0.45 ? "#" : k > 0.2 ? "%" : "*", MOON[1 + Math.min(2, Math.floor(k * 3))], x, y);
    }
    // the cliff, rough on its seaward side
    for (let y = cliffTop; y < cliffFoot; y++) {
      const edge = s.edge(y);
      for (let x = edge; x < cols; x++) {
        const r = hash(x, y * 7), col = ROCK[y === cliffTop || x === edge ? 2 : r < 0.5 ? 1 : 0];
        put(x === edge ? "/" : y === cliffTop ? (r < 0.5 ? "_" : "^") : r < 0.3 ? "#" : r < 0.6 ? "%" : ":", col, x, y);
      }
    }
    // the lighthouse
    TOWER_ART.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === " ") return;
      const col = c === "*" ? TOWER.l : c === "=" ? TOWER.r : c === "[" || c === "]" ? TOWER.g : j < 2 ? TOWER.d : TOWER.w;
      put(c, col, towerX + i, towerTop + j);
    }));
    s.drawnBase = false;
    return s;
  },

  draw(s, ctx, t) {
    const { ch, cw, cols, glyph, horizon, lamp } = s;
    ctx.drawImage(s.base, 0, 0);
    const put = (c, col, x, y) => { if (c !== " " && x >= 0 && x < cols) ctx.drawImage(glyph(c, col), x * cw, y * ch); };

    // the beam: it turns once every 12 s. Seen from the side it sweeps left and right, longest when it points across, and
    // flares when it points at you.
    const a = t * 6.283 / 12, across = Math.sin(a), toward = Math.cos(a);
    const beamAt = (x, y) => {
      if (!s.beam) return 0;
      const dx = (x - lamp.x) * ASPECT, dy = y - lamp.y;
      let v = 0;
      if (Math.sign(dx) === Math.sign(across) && Math.abs(across) > 0.05) {
        const along = Math.abs(dx), len = 22 + 90 * Math.abs(across);
        const spread = 0.6 + along * 0.085, off = Math.abs(dy - along * 0.05);
        if (along < len && off < spread) v = (1 - along / len) * (1 - off / spread) * (0.45 + 0.55 * Math.abs(across));
      }
      if (toward > 0.6) { const r = Math.hypot(dx, dy), R = 3 + 14 * (toward - 0.6) / 0.4; if (r < R) v = Math.max(v, (1 - r / R) * (toward - 0.6) / 0.4); }
      return v;
    };

    // stars twinkle (and hide behind the beam)
    for (const st of s.stars) {
      const k = 0.5 + 0.5 * Math.sin(t * 6.283 / st.p + st.ph);
      const lvl = st.big ? 1 + Math.round(k * 2) : Math.round(k * 2);
      if (beamAt(st.x, st.y) > 0.25) continue;
      put(k < 0.15 && !st.big ? "." : st.c, STAR[lvl], st.x, st.y);
    }

    // the beam in the sky: dashes, brighter near the lamp
    if (s.beam) {
      for (let y = Math.max(0, lamp.y - 16); y < horizon; y++) for (let x = 0; x < cols; x++) {
        const v = beamAt(x, y); if (v < 0.06) continue;
        if (x > s.tower.x - 1 && x < s.tower.x + 10 && y >= s.tower.y) continue;   // not over the tower itself
        if (x >= s.edge(y)) continue;
        const lv = Math.min(5, Math.floor(v * 6.5));
        put(lv > 3 ? "=" : lv > 1 ? "-" : "·", GLOW[lv], x, y);
      }
      put("*", GLOW[toward > 0.6 ? 5 : 4], lamp.x, lamp.y);
    }

    // the sea: rows nearer the bottom are closer, so their waves are bigger and move faster
    const rows = s.H / ch;
    for (let y = horizon; y < rows; y++) {
      const depth = (y - horizon) / (rows - horizon);   // 0 at the horizon, 1 at the bottom
      const sp = 0.35 + depth * 1.6, scale = 0.55 - depth * 0.3;
      for (let x = 0; x < cols; x++) {
        if (x >= s.edge(y)) continue;   // the cliff's foot
        if (y < horizon + 4 && x >= s.edge(y) - 2 && x > s.cliff - 12) { if (Math.sin(t * 2.2 + x + y) > -0.2) put(Math.sin(t * 3.1 + x) > 0.3 ? "*" : "~", SEA[5], x, y); continue; }   // surf
        const w = Math.sin(x * scale * 0.9 + t * sp + y * 1.7)
          + 0.6 * Math.sin(x * scale * 0.37 - t * sp * 0.6 + y * 0.9)
          + 0.35 * Math.sin(x * 0.11 + y * 3.1 + t * 0.4);
        let lvl = w > 1.25 ? 4 : w > 0.6 ? 3 : w > 0 ? 2 : w > -0.7 ? 1 : 0;
        let c = w > 1.25 ? "~" : w > 0.6 ? "-" : w > 0 ? "_" : w > -0.7 ? "." : " ";
        // the moon's path on the water
        const mx = s.moon.x + (y - horizon) * 0.15, spread = 2 + depth * 9;
        const dm = Math.abs(x - mx);
        if (dm < spread && Math.sin(x * 1.3 + y * 2.2 + t * 2.4) > 0.1 + dm / spread * 0.8) { c = dm < spread * 0.4 ? "=" : "-"; lvl = Math.min(5, lvl + 2); }
        const bv = beamAt(x, y);
        if (bv > 0.08 && c !== " ") { put(c, GLOW[Math.min(5, 1 + Math.floor(bv * 5))], x, y); continue; }
        if (c !== " ") put(c, SEA[Math.min(5, lvl + (depth > 0.6 ? 1 : 0))], x, y);
      }
    }

    // the sailboat crosses every 140 s, bobbing on the swell
    const span = cols + 24, bx = Math.round(((t / 140) % 1) * span) - 12;
    const by = horizon + 5 + Math.round(Math.sin(t * 1.4) * 0.6);
    BOAT_ART.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === " ") return;
      const col = c === "*" ? BOAT.l : j < 4 && (c === "\\" || c === "_") && i > 4 ? BOAT.s : c === "|" ? BOAT.m : BOAT.h;
      const y = by + j - BOAT_ART.length + 1;
      if (bx + i < s.edge(y)) put(c, col, bx + i, y);   // it sails behind the cliff
    }));
    // its lantern's reflection
    if (bx + 3 < s.edge(by + 1)) put("'", GLOW[3], bx + 3, by + 1 + (Math.sin(t * 3) > 0 ? 0 : 1));
  },
};
