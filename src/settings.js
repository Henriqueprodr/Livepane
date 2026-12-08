// The Settings window. Talks to the app through window.native (the same bridge as the panel); opened in a plain browser
// (for development) it runs on an in-memory store instead.

import { Store, wallDate, TUNING_DEFAULTS } from "./store.js";
import { CATALOG, COLLECTIONS, entry, optionsFor } from "./animations/catalog.js";
import { Preview } from "./animations/kinds.js";
import { makeTiles, stillInto } from "./animations/tiles.js";
import { OPEN_WEBUI_LICENSE } from "./animations/licenses.js";
import { sunDay, minuteOfDay, fmtTime, hhmm } from "./sun.js";
import { searchPlaces } from "./places.js";
import { ICONS } from "./panel.js";

const $ = id => document.getElementById(id);
const svg = s => `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'>${s}</svg>`).replace(/'/g, "%27")}')`;
const SIDE_ICONS = {
  gear: ICONS.gear, sun: ICONS.sun, pin: ICONS.pin, cloud: ICONS.cloud,
  scene: svg("<path fill='#000' d='M3 3h14v14H3zM5 5v8l3-3 3 3 2-2 2 2V5z'/>"),
  sliders: svg("<g fill='none' stroke='#000' stroke-width='1.9' stroke-linecap='round'><path d='M3 6h8M15 6h2M3 14h2M9 14h8'/><circle cx='13' cy='6' r='2.2'/><circle cx='7' cy='14' r='2.2'/></g>"),
  display: svg("<path fill='#000' fill-rule='evenodd' d='M2 3.5h16v10H2zm1.6 1.6v6.8h12.8V5.1zM7 16h6v1.5H7z'/>"),
  shuffle: svg("<g fill='none' stroke='#000' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'><path d='M2.5 6h3c3.5 0 5.5 8 9 8h3M2.5 14h3c1.4 0 2.4-1.2 3.3-2.8M11.2 8.8C12.1 7.2 13.1 6 14.5 6h3M15.5 3.5L18 6l-2.5 2.5M15.5 11.5L18 14l-2.5 2.5'/></g>"),
  info: svg("<path fill='#000' d='M9 8.5h2V15H9zM10 4.6a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6z'/>"),
};
document.querySelectorAll(".si").forEach(i => i.style.setProperty("--m", SIDE_ICONS[i.dataset.ic]));

// ---------- the bridge ----------
let n = window.native;
if (!n) {   // development in a browser
  const subs = [], st = new Store({ place: { name: "Munich", country: "Germany", lat: 48.1351, lon: 11.582 } }, s => subs.forEach(f => f(s)));
  n = {
    getState: async () => st.state, onState: cb => subs.push(cb), command: c => st.command(c, minuteOfDay(new Date())),
    getDisplays: async () => [{ id: "1", label: "Built-in Retina Display", primary: true, w: 1512, h: 982 }, { id: "2", label: "Studio Display", primary: false, w: 2560, h: 1440 }],
    onDisplays() {}, onSection() {}, appInfo: async () => ({ version: "dev" }), quit() {}, refreshWeather() {}, rotateNow() {}, openURL: u => open(u),
  };
}
let state = await n.getState();
let displays = await n.getDisplays();
const cmd = c => n.command(c);

// ---------- sections ----------
function showSection(name) {
  if (!document.querySelector(`section[data-sec="${name}"]`)) name = "general";
  document.querySelectorAll("section").forEach(s => s.classList.toggle("on", s.dataset.sec === name));
  document.querySelectorAll(".side button").forEach(b => b.classList.toggle("on", b.dataset.sec === name));
  try { localStorage.setItem("settings-section", name); } catch {}
  paintAll(true);
}
document.querySelectorAll(".side button").forEach(b => b.onclick = () => showSection(b.dataset.sec));
n.onSection(showSection);

// ---------- previews ----------
const place = () => state.place || { lat: 48.1351, lon: 11.582, name: "Munich" };
const hero = new Preview($("hero"), { width: 640, height: 360 }), lightHero = new Preview($("lightHero"), { width: 640, height: 240 });
let heroT = (Date.now() / 1000) % 3600, heroLast = 0;

const sceneUI = makeTiles($("sceneTiles"), { grouped: true, onClick: id => cmd({ type: "scene", id }) });
const rotUI = makeTiles($("rotTiles"), { grouped: true, onClick: id => {
  const cur = new Set(state.rotation.scenes || []);
  cur.has(id) ? cur.delete(id) : cur.add(id);
  cmd({ type: "rotation", patch: { scenes: CATALOG.map(a => a.id).filter(x => cur.has(x)) } });
} });
const sceneTiles = sceneUI.tiles, rotTiles = rotUI.tiles;
function paintThumbs(force) {
  if (force || document.querySelector('section[data-sec="wallpaper"].on')) sceneUI.paint(state, force);
  if (force || document.querySelector('section[data-sec="rotation"].on')) rotUI.paint(state, force);
}

// the picked animation's own settings, as switches under the preview (sun scenes: Overcast)
let optsFor = "";
function paintOptions() {
  const e = entry(state.scene), opts = optionsFor(state, e.id), key = e.id + JSON.stringify(opts);
  $("ocItem").hidden = !e.usesSun;
  if (key === optsFor) return;
  optsFor = key;
  $("heroOpts").querySelectorAll(".opt").forEach(x => x.remove());
  for (const o of e.options) {
    const l = document.createElement("label"); l.className = "item opt";
    l.innerHTML = o.type === "choice" ? `<span class="lbl"></span><select class="field"></select>` : `<span class="lbl"></span><input type="checkbox" class="switch">`;
    l.firstChild.textContent = o.label;
    if (o.type === "choice") {
      const sel = l.querySelector("select");
      for (const [v, name] of o.choices) { const op = document.createElement("option"); op.value = v; op.textContent = name; sel.append(op); }
      sel.value = opts[o.key];
      sel.onchange = () => cmd({ type: "animOption", id: e.id, patch: { [o.key]: sel.value } });
    } else {
      const inp = l.querySelector("input"); inp.checked = !!opts[o.key];
      inp.onchange = () => cmd({ type: "animOption", id: e.id, patch: { [o.key]: inp.checked } });
    }
    $("heroOpts").append(l);
  }
  $("heroOpts").hidden = !e.usesSun && !e.options.length;
}

// "Livepane isn't your screen saver yet": shown while the screen saver is on but macOS starts another one
let pickAt = 0;
function checkSaverPick(now) {
  const want = !!(state.saver && n.saverChosen);
  if (!want) { $("saverPick").hidden = true; return; }
  if (!now && Date.now() - pickAt < 3000) return;
  pickAt = Date.now();
  n.saverChosen().then(chosen => { $("saverPick").hidden = chosen !== false; });
}
if (n.openSaverSettings) $("saverPickBtn").onclick = () => n.openSaverSettings();
$("lockNow").onclick = () => n.lockWithAnimation && n.lockWithAnimation();
addEventListener("focus", () => checkSaverPick(true));

// ---------- generic controls ----------
document.querySelectorAll("input.switch[data-k]").forEach(el => el.onchange = () => {
  const k = el.dataset.k;
  if (k === "launchAtLogin") cmd({ type: "launchAtLogin", on: el.checked });
  else if (k === "saver") cmd({ type: "saver", on: el.checked });
  else if (k === "overcast") cmd({ type: "overcast", on: el.checked });
  else cmd({ type: "set", key: k, value: el.checked });
});
document.querySelectorAll(".seg[data-k]").forEach(seg => seg.querySelectorAll("button").forEach(b => b.onclick = () => cmd({ type: "set", key: seg.dataset.k, value: +b.dataset.v })));
document.querySelectorAll(".seg[data-r]").forEach(seg => seg.querySelectorAll("button").forEach(b => b.onclick = () => cmd({ type: "rotation", patch: { [seg.dataset.r]: b.dataset.v } })));
document.querySelector("input[data-r=shuffle]").onchange = e => cmd({ type: "rotation", patch: { shuffle: e.target.checked } });
$("rotNow").onclick = () => n.rotateNow();

// tuning sliders: live while dragging
let pendingTune = null;
document.querySelectorAll("input[data-t]").forEach(el => el.oninput = () => {
  pendingTune = Object.assign(pendingTune || {}, { [el.dataset.t]: +el.value });
  requestAnimationFrame(() => { if (pendingTune) { cmd({ type: "tuning", patch: pendingTune }); pendingTune = null; } });
  outFor(el);
});
const outFor = el => { const o = el.parentElement.querySelector("output"); if (!o) return;
  o.textContent = el.dataset.t === "speed" ? `${(+el.value).toFixed(2).replace(/\.?0+$/, "")}×` : el.dataset.w === "threshold" ? `${el.value}%` : `${Math.round(+el.value * 100)}%`; };
$("tuneReset").onclick = () => cmd({ type: "tuning", reset: true });

// wall colours
const SWATCHES = [["Taupe", "#8f7f6e"], ["Plaster", "#d2c9bb"], ["Sand", "#c2a888"], ["Terracotta", "#b46d52"], ["Clay", "#9a6a5a"], ["Sage", "#8e9a83"], ["Slate", "#6f7985"], ["Rose", "#bb918b"], ["Ink", "#3c3a3f"]];
{
  const host = $("swatches");
  const mk = (cls, title, color) => { const b = document.createElement("button"); b.className = "sw " + cls; b.title = title; b.setAttribute("aria-label", title); if (color) { b.style.background = color; b.dataset.c = color; } host.append(b); return b; };
  mk("def", "Scene default").onclick = () => cmd({ type: "tuning", patch: { wallColor: null } });
  for (const [name, c] of SWATCHES) mk("", name, c).onclick = () => cmd({ type: "tuning", patch: { wallColor: c } });
  const custom = mk("custom", "Custom colour");
  const inp = document.createElement("input"); inp.type = "color"; custom.append(inp);
  inp.oninput = () => cmd({ type: "tuning", patch: { wallColor: inp.value } });
  const l = document.createElement("span"); l.className = "swlbl"; l.id = "swName"; host.append(l);
}

// time
$("followSw").onchange = e => cmd(e.target.checked ? { type: "reset" } : { type: "follow", minute: minuteOfDay(new Date()) });
$("heldTime").onchange = e => { const [h, m] = e.target.value.split(":").map(Number); if (!isNaN(h)) cmd({ type: "hold", minute: h * 60 + (m || 0) }); };
$("timeReset").onclick = () => cmd({ type: "reset" });

// place
function fillCities() {
  const list = $("cityList"), q = $("citySearch").value.trim(), cur = state.place;
  list.innerHTML = "";
  if (!q) return;
  for (const p of searchPlaces(q).slice(0, 40)) {
    const b = document.createElement("button");
    b.className = cur && cur.name === p.name && cur.country === p.country ? "cur" : "";
    b.innerHTML = "<span></span><span></span>"; b.firstChild.textContent = p.name; b.lastChild.textContent = p.country;
    b.onclick = () => { cmd({ type: "place", place: { name: p.name, country: p.country, lat: p.lat, lon: p.lon } }); $("citySearch").value = ""; fillCities(); };
    list.append(b);
  }
}
$("citySearch").oninput = fillCities;
$("citySearch").onkeydown = e => { if (e.key === "Enter") $("cityList").querySelector("button")?.click(); };
$("locate").onclick = () => {
  $("locNote").textContent = "Finding where you are…";
  if (!navigator.geolocation) { $("locNote").textContent = "Location isn't available. Pick a city instead."; return; }
  navigator.geolocation.getCurrentPosition(p => {
    const lat = p.coords.latitude, lon = p.coords.longitude;
    let best = null, bd = 1e9;
    for (const c of searchPlaces("")) { const d = Math.hypot(c.lat - lat, (c.lon - lon) * Math.cos(lat * Math.PI / 180)); if (d < bd) { bd = d; best = c; } }
    cmd({ type: "place", auto: true, place: { name: bd < 1.2 ? best.name : "Here", country: bd < 1.2 ? best.country : "", lat, lon } });
    $("locNote").textContent = "";
  }, () => { $("locNote").textContent = "Location isn't available. Allow it in System Settings → Privacy, or pick a city."; }, { timeout: 12000, maximumAge: 3600e3 });
};
$("setCoords").onclick = () => {
  const lat = parseFloat($("lat").value), lon = parseFloat($("lon").value);
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) { $("locNote").textContent = "Latitude is −90 to 90, longitude −180 to 180."; return; }
  cmd({ type: "place", place: { name: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`, country: "", lat, lon } });
  $("locNote").textContent = "";
};

// weather
document.querySelector("input[data-w=auto]").onchange = e => cmd({ type: "weather", patch: { auto: e.target.checked } });
document.querySelector("input[data-w=threshold]").oninput = e => { outFor(e.target); cmd({ type: "weather", patch: { threshold: +e.target.value } }); };
$("wxRefresh").onclick = () => { $("wxStatus").textContent = "Checking…"; n.refreshWeather(); };

// displays
const optionList = COLLECTIONS.map(c => `<optgroup label="${c.name}">${CATALOG.filter(a => a.collection === c.id).map(a => `<option value="${a.id}">${a.name}</option>`).join("")}</optgroup>`).join("");
function paintDisplays() {
  const host = $("displayList");
  if (host.contains(document.activeElement)) return;   // don't rebuild a menu while it's open
  host.innerHTML = "";
  for (const d of displays) {
    const row = document.createElement("div"); row.className = "item";
    row.innerHTML = `<div class="drow"><div class="dthumb"></div><span class="lbl"><span></span><small>${d.w} × ${d.h}${d.primary ? " · main" : ""}</small></span></div>`;
    row.querySelector(".lbl span").textContent = d.label;
    const sel = document.createElement("select"); sel.className = "field";
    sel.innerHTML = `<option value="">Same as main (${entry(state.scene).name})</option>` + optionList;
    sel.value = state.perDisplay[d.id] || "";
    sel.onchange = () => cmd({ type: "display", id: d.id, scene: sel.value || null });
    row.append(sel); host.append(row);
    stillInto(row.querySelector(".dthumb"), state.perDisplay[d.id] || state.scene, { w: 128, h: 80 })(state);
  }
  if (displays.length < 2) { const p = document.createElement("div"); p.className = "item"; p.innerHTML = `<span class="lbl sec">Connect another display to give it its own wallpaper.</span>`; host.append(p); }
}
n.onDisplays(d => { displays = d; paintDisplays(); });

// about
n.appInfo().then(i => { $("version").textContent = `Version ${i.version}`; });
$("quit").onclick = () => n.quit();
$("sunstillLink").onclick = e => { e.preventDefault(); n.openURL("https://sunstill.app/"); };
$("owuiLink").onclick = e => { e.preventDefault(); n.openURL("https://github.com/open-webui/open-webui"); };
$("t3Link").onclick = e => { e.preventDefault(); n.openURL("https://www.t3skins.dev"); };
$("owuiLicense").textContent = OPEN_WEBUI_LICENSE;
{   // the app's mark: a window pane crossed by waves, in dusk colours
  const c = $("aboutIcon"), g = c.getContext("2d"), S = 192;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, "#172254"); grad.addColorStop(.55, "#6b3385"); grad.addColorStop(1, "#fa8c6b");
  rr(10, 10, S - 20, S - 20, 40); g.fillStyle = grad; g.fill();
  g.save(); g.clip();
  const glow = g.createRadialGradient(S * .62, S * .4, 0, S * .62, S * .4, S * .36); glow.addColorStop(0, "rgba(255,217,166,.55)"); glow.addColorStop(1, "rgba(255,217,166,0)");
  g.fillStyle = glow; g.fillRect(0, 0, S, S);
  g.lineCap = "round"; g.lineWidth = S * .035;
  for (const [y, a] of [[.44, .85], [.58, .6], [.72, .38]]) {
    g.strokeStyle = `rgba(255,255,255,${a})`; g.beginPath();
    for (let i = 0; i <= 48; i++) { const t = i / 48, x = 6 + (S - 12) * t, yy = S * y + Math.sin(t * Math.PI * 2) * S * .05; i ? g.lineTo(x, yy) : g.moveTo(x, yy); }
    g.stroke();
  }
  g.restore();
  g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = S * .03; rr(28, 28, S - 56, S - 56, 19); g.stroke();
  g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = S * .018; g.beginPath(); g.moveTo(S / 2, 28); g.lineTo(S / 2, S - 28); g.stroke();
}

// ---------- keeping the controls in step with the state ----------
const isActive = el => document.activeElement === el && (el.type === "range" || el.type === "time" || el.tagName === "SELECT");
function paintAll(force) {
  const s = state, p = place();
  document.querySelectorAll("input.switch[data-k]").forEach(el => { el.checked = !!s[el.dataset.k]; });
  checkSaverPick();
  document.querySelectorAll(".seg[data-k]").forEach(seg => seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.v === +s[seg.dataset.k])));
  document.querySelectorAll(".seg[data-r]").forEach(seg => seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === s.rotation[seg.dataset.r])));
  document.querySelector("input[data-r=shuffle]").checked = !!s.rotation.shuffle;
  const t = Object.assign({}, TUNING_DEFAULTS, s.tuning);
  document.querySelectorAll("input[data-t]").forEach(el => { if (!isActive(el)) el.value = t[el.dataset.t]; outFor(el); });
  document.querySelectorAll("#swatches .sw").forEach(b => b.classList.toggle("on", b.classList.contains("def") ? !t.wallColor : b.classList.contains("custom") ? !!t.wallColor && !SWATCHES.some(x => x[1] === t.wallColor) : b.dataset.c === t.wallColor));
  $("swName").textContent = !t.wallColor ? "Scene default" : (SWATCHES.find(x => x[1] === t.wallColor) || ["Custom"])[0];
  // wallpaper
  const sc = entry(s.scene);
  $("heroName").textContent = sc.name; $("heroTag").textContent = sc.tagline;
  paintOptions();
  $("sunTuneNote").textContent = sc.usesSun ? "" : `(${sc.name} isn't one of them)`;
  $("sunTune").classList.toggle("dim", !sc.usesSun);
  sceneTiles.forEach(x => x.b.classList.toggle("sel", x.id === s.scene));
  const rs = new Set(s.rotation.scenes || []); rotTiles.forEach(x => x.b.classList.toggle("sel", rs.has(x.id)));
  $("ocNote").textContent = s.weather.auto ? "Set by the live weather. Turning it by hand switches live overcast off." : "Soft, diffuse light, as on a cloudy day.";
  // time & place
  const m = minuteOfDay(wallDate(s));
  $("followSw").checked = !!s.follow;
  if (!isActive($("heldTime"))) $("heldTime").value = hhmm(m);
  $("timeNote").textContent = s.follow ? "The wall shows the current time." : `Held at ${fmtTime(m, s.clock24 !== false)} until you reset it.`;
  $("timeReset").disabled = !!s.follow; $("timeReset").style.opacity = s.follow ? .45 : 1;
  const day = sunDay(new Date(), p.lat, p.lon), f = v => fmtTime(Math.round(v), s.clock24 !== false);
  $("placeName").textContent = p.name + (p.country ? `, ${p.country}` : "");
  $("placeRange").textContent = day.rise != null && day.set != null ? `Sunrise ${f(day.rise)} · Sunset ${f(day.set)}` : day.up ? "Sun up all day" : "Sun down all day";
  if (document.activeElement !== $("lat") && document.activeElement !== $("lon")) { $("lat").value = p.lat.toFixed(4); $("lon").value = p.lon.toFixed(4); }
  // weather
  const w = s.weather;
  document.querySelector("input[data-w=auto]").checked = !!w.auto;
  const th = document.querySelector("input[data-w=threshold]"); if (!isActive(th)) th.value = w.threshold; outFor(th);
  $("wxStatus").textContent = w.error ? `Couldn't check the weather (${w.error})` : w.cloud != null && w.at
    ? `Cloud cover ${Math.round(w.cloud)}% at ${fmtTime(minuteOfDay(new Date(w.at)), s.clock24 !== false)} · Overcast ${s.overcast ? "on" : "off"}` : w.auto ? "Checking…" : "No reading yet";
  if (force || document.querySelector('section[data-sec="displays"].on')) paintDisplays();
  paintThumbs(force);
}
function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) return;
  const now = performance.now(); if (now - (animate.last || 0) < 1000 / 24) return; animate.last = now;
  const sp = state.tuning && typeof state.tuning.speed === "number" ? state.tuning.speed : 1;
  heroT += Math.min(0.25, (now - (heroLast || now)) / 1000) * sp; heroLast = now;
  const t = entry(state.scene).usesSun ? now / 1000 : heroT;
  if (document.querySelector('section[data-sec="wallpaper"].on')) hero.show(state, t); else if (hero.inst) hero.destroy();
  if (document.querySelector('section[data-sec="light"].on')) lightHero.show(state, t); else if (lightHero.inst) lightHero.destroy();
}
n.onState(s => { state = s; paintAll(false); });

let start = new URLSearchParams(location.search).get("section");
try { start = start || localStorage.getItem("settings-section"); } catch {}
showSection(start || "general");
requestAnimationFrame(animate);
setInterval(() => paintAll(false), 15000);
