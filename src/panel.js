// The menu-bar panel. mountPanel(root, host) builds it into root and talks to the app through host:
//   host.state            the current state (kept fresh by host.onState)
//   host.onState(cb)      called with the new state whenever it changes
//   host.command(cmd)     scene / follow / hold / release / overcast / place / animOption
//   host.locate()         Promise<{lat, lon} | null>: the computer's location, if allowed
//   host.isApp            true inside the Mac app (the panel then draws the wall behind its glass itself)
//   host.backdropRect()   inside the app: the panel's rectangle on its display, as fractions {x, y, w, h}
//   host.resize(h)        inside the app: the panel's height changed

import { WallRenderer } from "./render.js";
import { sunDay, minuteOfDay, fmtTime } from "./sun.js";
import { COLLECTIONS, entry, optionsFor } from "./animations/catalog.js";
import { Preview } from "./animations/kinds.js";
import { makeTiles } from "./animations/tiles.js";
import { wallDate, clock } from "./store.js";
import { searchPlaces } from "./places.js";

const svg = s => `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'>${s}</svg>`).replace(/'/g, "%27")}')`;
export const ICONS = {
  sun: svg("<circle cx='10' cy='10' r='4' fill='#000'/><g stroke='#000' stroke-width='1.8' stroke-linecap='round'><path d='M10 1.5v2.3M10 16.2v2.3M1.5 10h2.3M16.2 10h2.3M4 4l1.6 1.6M14.4 14.4L16 16M4 16l1.6-1.6M14.4 5.6L16 4'/></g>"),
  pin: svg("<path d='M10 1.5a6.5 6.5 0 0 0-6.5 6.5c0 4.6 6.5 10.5 6.5 10.5s6.5-5.9 6.5-10.5A6.5 6.5 0 0 0 10 1.5zm0 9.2a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4z' fill='#000' fill-rule='evenodd'/>"),
  cloud: svg("<path d='M5.6 16.5h9.3a4 4 0 0 0 .5-8 5.4 5.4 0 0 0-10.2 1.6 3.2 3.2 0 0 0 .4 6.4z' fill='#000'/>"),
  rise: svg("<g fill='none' stroke='#000' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><path d='M10 13V3.5M6 7.5l4-4 4 4M3 17.5h14'/></g>"),
  set: svg("<g fill='none' stroke='#000' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><path d='M10 3.5V13M6 9l4 4 4-4M3 17.5h14'/></g>"),
  back: svg("<path d='M12.5 4L6.5 10l6 6' fill='none' stroke='#000' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/>"),
  locate: svg("<path d='M17.5 2.5L2.5 9l6.6 1.9L11 17.5z' fill='#000'/>"),
  reset: svg("<g fill='none' stroke='#000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M4.2 7.2A6.2 6.2 0 1 1 3.8 11.6'/><path d='M3.6 3.4v4.2h4.2'/></g>"),
  gear: svg("<path fill='#000' fill-rule='evenodd' d='M8.6 1.5h2.8l.45 2.2a6.6 6.6 0 0 1 1.6.93l2.13-.72 1.4 2.42-1.68 1.5a6.7 6.7 0 0 1 0 1.86l1.68 1.5-1.4 2.42-2.13-.72a6.6 6.6 0 0 1-1.6.93l-.45 2.2H8.6l-.45-2.2a6.6 6.6 0 0 1-1.6-.93l-2.13.72-1.4-2.42 1.68-1.5a6.7 6.7 0 0 1 0-1.86l-1.68-1.5 1.4-2.42 2.13.72a6.6 6.6 0 0 1 1.6-.93zM10 7.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z'/>"),
  option: svg("<g fill='none' stroke='#000' stroke-width='1.9' stroke-linecap='round'><path d='M3 6h8M15 6h2M3 14h2M9 14h8'/></g><circle cx='13' cy='6' r='2.2' fill='none' stroke='#000' stroke-width='1.9'/><circle cx='7' cy='14' r='2.2' fill='none' stroke='#000' stroke-width='1.9'/>"),
  saver: svg("<path d='M3 3.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 17 15H3a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 3 3.5zm.3 1.8v8h13.4v-8z' fill='#000' fill-rule='evenodd'/><path d='M6 18h8' stroke='#000' stroke-width='1.8' stroke-linecap='round'/><path d='M11.5 6.6a3.3 3.3 0 1 0 2.9 4.6 2.6 2.6 0 0 1-2.9-4.6z' fill='#000'/>"),
};

// day strip colours (night, blue hour, rose, sunrise orange, pale gold, sky ... and back) placed relative to sunrise and sunset
function stripGradient(rise, set) {
  if (rise == null || set == null) {
    return rise == null && set == null ? null : null;
  }
  const r = rise / 1440, s = set / 1440, mid = (r + s) / 2;
  const stops = [["#28304d", 0], ["#3b4670", r - 0.0335], ["#c48a86", r - 0.0135], ["#f0b078", r], ["#f5d6a6", r + 0.0365],
    ["#cfe2f2", Math.min(r + 0.1065, mid)], ["#bad8f2", mid], ["#cfe2f2", Math.max(s - 0.0937, mid)], ["#f5d0a0", s - 0.0287],
    ["#ec9c62", s], ["#b57780", s + 0.0223], ["#3b4670", s + 0.0513], ["#28304d", 1]];
  return `linear-gradient(90deg,${stops.map(([c, p]) => [c, Math.min(1, Math.max(0, p))]).sort((a, b) => a[1] - b[1]).map(([c, p]) => `${c} ${(p * 100).toFixed(2)}%`).join(",")})`;
}

export function mountPanel(root, host) {
  root.innerHTML = `
<section class="panel${host.isApp ? " app" : ""}" aria-label="Wallpaper panel">
  ${host.isApp ? `<canvas class="backdrop" width="96" height="200"></canvas>` : ""}
  <div class="hd"><b data-id="name">Blinds</b><span class="hd-r">${host.openSettings ? `<button class="gear" data-id="gear" aria-label="Settings" title="Settings"><i class="icon" style="--m:${ICONS.gear}"></i></button>` : ""}<button class="reset" data-id="reset" tabindex="-1" aria-label="Back to the current time" title="Back to the current time"><i class="icon" style="--m:${ICONS.reset}"></i><span>Reset</span></button><b class="t" data-id="time">00:00</b></span></div>
  <div class="frame" data-id="preview" aria-label="Preview"></div>
  <div class="slider" data-id="slider" tabindex="0" role="slider" aria-label="Wallpaper time" aria-valuemin="0" aria-valuemax="1439">
    <div class="strip" data-id="strip"></div>
    <div class="tick" data-id="tr"></div><div class="tick" data-id="ts"></div>
    <div class="ends"><span data-id="e0">00:00</span><span data-id="e24">24:00</span></div>
    <div class="tlab" data-id="lr"><i class="icon" style="--m:${ICONS.rise}"></i><span></span></div>
    <div class="tlab" data-id="ls"><i class="icon" style="--m:${ICONS.set}"></i><span></span></div>
    <div class="knob" data-id="knob"><div class="ring"></div></div>
    <div class="bubble" data-id="bubble">00:00</div>
  </div>
  <div class="body">
    <div class="chips" data-id="chips" role="tablist" aria-label="Collections"></div>
    <div class="tiles" data-id="tiles"></div>
    <div class="rows">
      <div class="optrows" data-id="opts"></div>
      <button class="row sunonly" data-id="follow" role="switch" aria-checked="true"><span class="ic"><i class="icon" style="--m:${ICONS.sun};width:14px;height:14px"></i></span><span class="grow">Follow the sun</span><span class="sw"></span></button>
      <button class="row sunonly" data-id="place" aria-label="Place"><span class="ic"><i class="icon" style="--m:${ICONS.pin};width:10px;height:13px"></i></span><span class="grow" data-id="pname">—</span><span class="sec" data-id="prange"></span></button>
      <button class="row sunonly" data-id="overcast" role="switch" aria-checked="false"><span class="ic"><i class="icon" style="--m:${ICONS.cloud};width:14px;height:10px"></i></span><span class="grow">Overcast</span><span class="sw"></span></button>
      ${host.isApp ? `<button class="row" data-id="saver" role="switch" aria-checked="false" title="The wallpaper as your screen saver"><span class="ic"><i class="icon" style="--m:${ICONS.saver};width:15px;height:14px"></i></span><span class="grow">Screen saver</span><span class="sw"></span></button>` : ""}
    </div>
    <div class="picker" data-id="picker">
      <div class="pk-top"><button class="pk-back" data-id="pkback" aria-label="Back"><i class="icon" style="--m:${ICONS.back};width:12px;height:12px"></i></button>
        <input class="pk-search" data-id="pksearch" placeholder="Search for a city" spellcheck="false" autocomplete="off"></div>
      <button class="pk-locate" data-id="pklocate"><i class="icon" style="--m:${ICONS.locate};width:11px;height:11px"></i><span>Use my location</span></button>
      <div class="pk-note" data-id="pknote"></div>
      <div class="pk-list" data-id="pklist"></div>
    </div>
  </div>
</section>`;
  const panel = root.querySelector(".panel");
  const $ = id => panel.querySelector(`[data-id="${id}"]`);
  const preview = new Preview($("preview"), { width: 640, height: 360 });
  const backdrop = panel.querySelector(".backdrop");
  const backR = backdrop ? new WallRenderer(document.createElement("canvas")) : null;

  // tiles, one collection at a time (or all of them)
  const tileUI = makeTiles($("tiles"), { onClick: id => host.command({ type: "scene", id }) });
  const tiles = tileUI.tiles;
  let coll = null;
  try { coll = localStorage.getItem("panel-collection"); } catch {}
  if (coll !== "all" && !COLLECTIONS.some(c => c.id === coll)) coll = entry(host.state.scene).collection;
  const chips = [["all", "All"], ...COLLECTIONS.map(c => [c.id, c.name])].map(([id, name]) => {
    const b = document.createElement("button");
    b.className = "chip"; b.textContent = name; b.setAttribute("role", "tab");
    b.onclick = () => { coll = id; try { localStorage.setItem("panel-collection", id); } catch {} showColl(); };
    $("chips").append(b);
    return { b, id };
  });
  function showColl() {
    tileUI.filter(coll === "all" ? null : coll);
    chips.forEach(c => { c.b.classList.toggle("on", c.id === coll); c.b.setAttribute("aria-selected", String(c.id === coll)); });
  }
  showColl();

  // the animation's own settings, as switch rows (Light & Shadow scenes have the sun rows instead)
  let optFor = "";
  function fillOptions() {
    const e = entry(host.state.scene), opts = optionsFor(host.state, e.id), key = e.id + JSON.stringify(opts);
    if (key === optFor) return;
    optFor = key;
    const box = $("opts"); box.innerHTML = "";
    for (const o of e.options) {
      const b = document.createElement("button");
      b.className = "row";
      if (o.type === "choice") {   // a row that steps through the choices, showing the current one
        const i = Math.max(0, o.choices.findIndex(c => c[0] === opts[o.key]));
        b.innerHTML = `<span class="ic"><i class="icon" style="--m:${ICONS.option};width:14px;height:14px"></i></span><span class="grow"></span><span class="val"></span>`;
        b.querySelector(".val").textContent = o.choices[i][1];
        b.title = `${o.label}: ${o.choices.map(c => c[1]).join(", ")}`;
        b.onclick = () => host.command({ type: "animOption", id: e.id, patch: { [o.key]: o.choices[(i + 1) % o.choices.length][0] } });
      } else {
        b.setAttribute("role", "switch"); b.setAttribute("aria-checked", String(!!opts[o.key]));
        b.innerHTML = `<span class="ic"><i class="icon" style="--m:${ICONS.option};width:14px;height:14px"></i></span><span class="grow"></span><span class="sw"></span>`;
        b.onclick = () => host.command({ type: "animOption", id: e.id, patch: { [o.key]: !opts[o.key] } });
      }
      b.querySelector(".grow").textContent = o.label;
      box.append(b);
    }
  }

  $("follow").onclick = () => host.command({ type: "follow", minute: minuteOfDay(clock.now()) });
  $("reset").onclick = () => host.command({ type: "reset" });
  if ($("gear")) $("gear").onclick = () => host.openSettings();
  $("overcast").onclick = () => host.command({ type: "overcast" });
  if ($("saver")) $("saver").onclick = () => host.command({ type: "saver" });

  // slider: press or drag holds the wall at that minute; letting go hands it back to the sun after a moment
  const sl = $("slider");
  let dragging = false, localMinute = null;
  const minuteAt = e => { const r = sl.getBoundingClientRect(); return Math.min(Math.max((e.clientX - r.left) / r.width * 1440, 0), 1439); };
  sl.addEventListener("pointerdown", e => { sl.setPointerCapture(e.pointerId); dragging = true; sl.classList.add("drag"); localMinute = minuteAt(e); host.command({ type: "hold", minute: localMinute, dragging: true }); paint(true); });
  sl.addEventListener("pointermove", e => { if (!dragging) return; localMinute = minuteAt(e); host.command({ type: "hold", minute: localMinute, dragging: true }); paint(true); });
  const end = () => { if (!dragging) return; dragging = false; sl.classList.remove("drag"); host.command({ type: "release" }); };
  sl.addEventListener("pointerup", end); sl.addEventListener("pointercancel", end);
  sl.addEventListener("keydown", e => {
    const d = e.key === "ArrowRight" ? 15 : e.key === "ArrowLeft" ? -15 : 0;
    if (!d) return;
    e.preventDefault();
    const m = minuteOfDay(wallDate(host.state));
    localMinute = Math.min(Math.max(m + d, 0), 1439);
    host.command({ type: "hold", minute: localMinute }); host.command({ type: "release" }); paint(true);
  });
  sl.addEventListener("keydown", e => {
    if (e.key === "Escape" && !host.state.follow) { e.stopPropagation(); host.command({ type: "reset" }); }
  });

  // place picker
  const list = $("pklist"), search = $("pksearch"), note = $("pknote");
  function fillList() {
    const cur = host.state.place;
    list.innerHTML = "";
    for (const p of searchPlaces(search.value).slice(0, 80)) {
      const b = document.createElement("button");
      b.className = "pk-item" + (cur && cur.name === p.name && cur.country === p.country ? " cur" : "");
      b.innerHTML = `<span></span><span class="sec"></span>`;
      b.firstChild.textContent = p.name; b.lastChild.textContent = p.country;
      b.onclick = () => { host.command({ type: "place", place: { name: p.name, country: p.country, lat: p.lat, lon: p.lon } }); closePicker(); };
      list.append(b);
    }
    if (!list.children.length) list.innerHTML = `<div class="pk-note" style="padding:6px 10px">No match</div>`;
  }
  function openPicker() { panel.classList.add("picking"); search.value = ""; note.textContent = ""; fillList(); setTimeout(() => search.focus(), 30); }
  function closePicker() { panel.classList.remove("picking"); }
  $("place").onclick = openPicker;
  $("pkback").onclick = closePicker;
  search.addEventListener("input", fillList);
  search.addEventListener("keydown", e => { if (e.key === "Escape") closePicker(); if (e.key === "Enter") list.querySelector(".pk-item")?.click(); });
  $("pklocate").onclick = async () => {
    note.textContent = "Finding where you are…";
    const loc = await host.locate().catch(() => null);
    if (!loc) { note.textContent = "Location isn't available. Pick a city instead."; return; }
    const near = nearestPlace(loc.lat, loc.lon);
    host.command({ type: "place", auto: true, place: { name: near ? near.name : "Here", country: near ? near.country : "", lat: loc.lat, lon: loc.lon } });
    closePicker();
  };
  function nearestPlace(lat, lon) {
    let best = null, bd = 1e9;
    for (const p of searchPlaces("")) { const d = Math.hypot(p.lat - lat, (p.lon - lon) * Math.cos(lat * Math.PI / 180)); if (d < bd) { bd = d; best = p; } }
    return bd < 1.2 ? best : null;
  }

  // painting
  let lastThumbKey = "", lastStatic = "", clockT = (Date.now() / 1000) % 3600;
  function paint(force) {
    const s = host.state, place = s.place || { lat: 48.1351, lon: 11.582, name: "Munich" };
    const now = clock.now();
    const date = dragging && localMinute != null ? wallDate({ follow: false, held: localMinute }, now) : wallDate(s, now);
    const m = minuteOfDay(date), t = fmtTime(m, s.clock24 !== false);
    const day = sunDay(date, place.lat, place.lon);
    const sc = entry(s.scene), sun = sc.usesSun;
    panel.classList.toggle("nosun", !sun);
    fillOptions();

    $("name").textContent = sc.name; $("time").textContent = t; $("bubble").textContent = t;
    const w = sl.clientWidth, x = w * m / 1440;
    $("knob").style.left = x + "px"; $("bubble").style.left = Math.min(Math.max(x, 24), w - 24) + "px";
    sl.setAttribute("aria-valuenow", Math.floor(m)); sl.setAttribute("aria-valuetext", t);
    $("follow").setAttribute("aria-checked", String(!!s.follow));
    const isHeld = sun && (!s.follow || dragging);
    $("reset").classList.toggle("on", isHeld); $("reset").tabIndex = isHeld ? 0 : -1;
    $("overcast").classList.toggle("auto", !!(s.weather && s.weather.auto));
    $("overcast").setAttribute("aria-checked", String(!!s.overcast));
    if ($("saver")) $("saver").setAttribute("aria-checked", String(!!s.saver));

    const stat = `${day.rise}|${day.set}|${place.name}|${w}|${s.scene}|${s.clock24}|${sun}`;
    if (stat !== lastStatic) {
      lastStatic = stat;
      const g = stripGradient(day.rise, day.set);
      $("strip").style.background = g || (day.up ? "linear-gradient(90deg,#cfe2f2,#bad8f2,#cfe2f2)" : "linear-gradient(90deg,#28304d,#3b4670,#28304d)");
      for (const [tk, lb, v] of [["tr", "lr", day.rise], ["ts", "ls", day.set]]) {
        const show = v != null;
        $(tk).style.display = $(lb).style.display = show ? "" : "none";
        if (show) { const p = (v / 1440 * 100).toFixed(2) + "%"; $(tk).style.left = p; $(lb).style.left = p; $(lb).querySelector("span").textContent = fmtTime(Math.round(v), s.clock24 !== false); }
      }
      $("e0").style.visibility = day.rise != null && w * day.rise / 1440 < 46 ? "hidden" : "";
      $("e24").style.visibility = day.set != null && w * (1 - day.set / 1440) < 46 ? "hidden" : "";
      $("pname").textContent = place.name;
      const f = v => fmtTime(Math.round(v), s.clock24 !== false);
      $("prange").textContent = day.rise != null && day.set != null ? `${f(day.rise)} to ${f(day.set)}` : day.up ? "Sun up all day" : "Sun down all day";
      tiles.forEach(tl => tl.b.classList.toggle("sel", tl.id === s.scene));
    }

    const pnow = performance.now(), speed = s.tuning && typeof s.tuning.speed === "number" ? s.tuning.speed : 1;
    clockT += Math.min(0.25, (pnow - (paint.last || pnow)) / 1000) * speed; paint.last = pnow;
    preview.show(s, sun ? pnow / 1000 : clockT, { date });

    const key = `${Math.floor(m / (dragging ? 5 : 2))}|${s.overcast}|${place.lat}|${place.lon}`;
    if (force || key !== lastThumbKey) {
      if (key !== lastThumbKey || !dragging || performance.now() - (paint.tt || 0) > 120) {
        lastThumbKey = key; paint.tt = performance.now();
        tileUI.paint(dragging && localMinute != null ? Object.assign({}, s, { follow: false, held: localMinute }) : s, force);
      }
    }

    if (backdrop && !sun) {   // the frosted glass over an animation that isn't a wall: its own colours, blurred
      if (backdrop.dataset.bg !== sc.id) { backdrop.dataset.bg = sc.id; backdrop.width = backdrop.height = 8; backdrop.getContext("2d").clearRect(0, 0, 8, 8); backdrop.style.background = sc.backdrop || sc.tone; }
    } else if (backR && host.backdropRect) {
      if (backdrop.dataset.bg) { backdrop.dataset.bg = ""; backdrop.style.background = ""; }
      const r = host.backdropRect();
      if (r) {
        const bc = backR.canvas; const BW = 240, BH = Math.round(240 / (r.aspect || 1.6));
        if (bc.width !== BW || bc.height !== BH) { bc.width = BW; bc.height = BH; }
        backR.render({ scene: sc.id, date, lat: place.lat, lon: place.lon, overcast: s.overcast, t: pnow / 1000, tuning: s.tuning });
        const bx = backdrop.getContext("2d");
        const cw = backdrop.width = Math.max(8, Math.round(r.w * BW)), ch = backdrop.height = Math.max(8, Math.round(r.h * BH));
        bx.drawImage(bc, r.x * BW, r.y * BH, r.w * BW, r.h * BH, 0, 0, cw, ch);
      }
    }
  }

  // animation: the preview moves (leaves, water) while the panel is shown
  // (it stops altogether while the panel is closed: the Mac app keeps its hidden panel window alive, still "visible" to the page)
  let raf = 0, lastFrame = 0;
  const active = () => !document.hidden && (!host.isShown || host.isShown());
  function loop(ts) {
    raf = 0;
    if (!active()) return;
    raf = requestAnimationFrame(loop);
    if (ts - lastFrame < 1000 / 24) return;
    lastFrame = ts;
    paint(false);
  }
  const resume = () => { if (!raf && active()) raf = requestAnimationFrame(loop); };
  document.addEventListener("visibilitychange", resume);
  raf = requestAnimationFrame(loop);
  host.onState(() => paint(true));
  addEventListener("resize", () => { lastStatic = ""; paint(true); });

  if (host.resize) new ResizeObserver(() => host.resize(Math.ceil(panel.getBoundingClientRect().height))).observe(panel);
  paint(true);
  return { panel, paint, closePicker, resume };
}
