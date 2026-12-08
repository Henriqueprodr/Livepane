// Livepane, the Mac app: a menu-bar icon whose panel picks the scene and the time, a wallpaper window on every display,
// sitting at desktop level under the icons, painting sunlight on a wall that follows the real sun where you are,
// and a Settings window for everything else.

import { app, BrowserWindow, Tray, Menu, nativeImage, screen, ipcMain, powerMonitor, session, shell, net, globalShortcut } from "electron";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { execFile, spawn } from "node:child_process";
import os from "node:os";
import crypto from "node:crypto";
import { Store, sceneFor } from "./web/store.js";
import { guessPlace } from "./web/places.js";
import { ANIMATION_IDS, entry, optionsFor } from "./web/animations/catalog.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, "web"), ASSETS = path.join(ROOT, "assets");   // web/ is a copy of ../src made by the build
const PRELOAD = path.join(ROOT, "preload.cjs");
const SETTINGS = () => path.join(app.getPath("userData"), "settings.json");
const M = { side: 22, top: 4, bottom: 46 };   // room around the panel card for its shadow
const DEBUG = !!process.env.LIVEPANE_DEBUG;

// LIVEPANE_DATA_DIR runs Livepane on another data folder (scripts/demo.sh, tests), next to the one you use every day.
// It is set before the single-instance lock, which belongs to the data folder.
const DATA_OVERRIDE = process.env.LIVEPANE_DATA_DIR ? path.resolve(process.env.LIVEPANE_DATA_DIR) : null;
if (DATA_OVERRIDE) { fs.mkdirSync(DATA_OVERRIDE, { recursive: true }); app.setPath("userData", DATA_OVERRIDE); }
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setName("Livepane");

// The wallpaper must never show a stale or empty frame when it comes back into view: Chromium otherwise treats a desktop
// window covered by other apps as hidden, stops drawing it and may drop its pixels, so returning to the desktop showed an old
// frame (or the window's background colour) for a moment.
app.commandLine.appendSwitch("disable-backgrounding-occluded-windows");
app.commandLine.appendSwitch("disable-renderer-backgrounding");
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion");

// ---------- debug log ----------
const LOG = () => path.join(app.getPath("userData"), "debug.log");
const log = (...a) => { if (!DEBUG) return; try { fs.appendFileSync(LOG(), `${new Date().toISOString()} ${a.join(" ")}\n`); } catch {} };

// ---------- state ----------
let store, tray = null, panel = null, panelRect = null, settingsWin = null, walls = new Map(), saveTimer = null, paused = false, onBattery = false;

// Livepane was called Sunpatch: on the first launch under the new name, its settings and the remembered desktop pictures come along
function migrateFromSunpatch() {
  const now = app.getPath("userData"), old = path.join(path.dirname(now), "Sunpatch");
  if (fs.existsSync(path.join(now, "settings.json")) || !fs.existsSync(path.join(old, "settings.json"))) return;
  try {
    fs.mkdirSync(now, { recursive: true });
    fs.copyFileSync(path.join(old, "settings.json"), path.join(now, "settings.json"));
    if (fs.existsSync(path.join(old, "extra.json"))) {
      const extra = JSON.parse(fs.readFileSync(path.join(old, "extra.json"), "utf8"));
      delete extra.stillSlots;   // those stills stay in the old folder
      fs.writeFileSync(path.join(now, "extra.json"), JSON.stringify(extra, null, 2));
    }
    log("migrated settings from", old);
  } catch (e) { console.error("migrate:", e); }
}
function load() { try { return JSON.parse(fs.readFileSync(SETTINGS(), "utf8")); } catch { return {}; } }
function save() {
  if (process.env.LIVEPANE_SNAPSHOT) return;   // self-tests leave the real settings alone
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.mkdirSync(path.dirname(SETTINGS()), { recursive: true }); fs.writeFileSync(SETTINGS(), JSON.stringify(store.persistable(), null, 2)); } catch (e) { console.error(e); }
  }, 400);
}
const live = w => w && !w.isDestroyed();
// each wallpaper stops drawing while the Mac sleeps or is locked, and while other windows cover its screen
function sendPower() {
  for (const w of walls.values()) if (live(w)) w.webContents.send("power", { paused: paused || covered.has(w._displayId), onBattery });
}
function broadcast() {
  const s = store.state;
  for (const w of [panel, settingsWin, ...walls.values()]) if (live(w)) w.webContents.send("state", s);
}

// ---------- the native helper: Wallpaper settings, the desktop picture, and whether anyone can see the wallpaper ----------
// Livepane never puts its own pictures on the Mac's desktop: macOS adds every picture an app sets to System Settings →
// Wallpaper → "Your Photos", for good. Its pictures live in ~/Pictures/Livepane instead (one still per animation), which
// Wallpaper settings show as a section of their own; choosing one there switches the live wallpaper to that animation.
// Older versions did set stills (Application Support/Livepane/stills): on launch, any screen or Space still showing one gets
// the picture from before Livepane back, and those stills are taken out of Your Photos.
const RES = () => (app.isPackaged ? process.resourcesPath : path.join(ROOT, "build"));
const HELPER = () => path.join(RES(), "desktop-picture");
const SAVER_DST = path.join(os.homedir(), "Library", "Screen Savers", "Livepane.saver");
const EXTRA = () => path.join(app.getPath("userData"), "extra.json");
const OLD_STILLS = () => [path.join(app.getPath("userData"), "stills") + "/", path.join(path.dirname(app.getPath("userData")), "Sunpatch", "stills") + "/"];
const LIBRARY = () => path.join(app.getPath("pictures"), "Livepane");
const loadExtra = () => { try { return JSON.parse(fs.readFileSync(EXTRA(), "utf8")); } catch { return {}; } };
const saveExtra = patch => { try { fs.writeFileSync(EXTRA(), JSON.stringify(Object.assign(loadExtra(), patch), null, 2)); } catch {} };
const runHelper = args => new Promise(res => execFile(HELPER(), args, (err, out) => res(err ? null : String(out).trim())));
// Self-tests and runs on another data folder never touch the desktop picture, Wallpaper settings, the screen saver, the
// login item or the lock shortcut: those belong to the Livepane you use every day.
const SANDBOXED = !!process.env.LIVEPANE_SNAPSHOT || !!DATA_OVERRIDE;

let daemon = null, saverOn = null;
const covered = new Set();   // display ids whose wallpaper is hidden under other windows
function helperDaemon() {
  if (SANDBOXED) return null;
  if (daemon && daemon.exitCode === null && !daemon.killed) return daemon;
  if (!fs.existsSync(HELPER())) return null;
  daemon = spawn(HELPER(), ["serve"], { stdio: ["pipe", "pipe", "pipe"] });
  let buf = "";
  daemon.stdout.on("data", d => {
    buf += String(d);
    let i;
    while ((i = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) helperEvent(line); }
  });
  daemon.stderr.on("data", d => log("helper-err", String(d).trim()));
  daemon.on("exit", c => { log("helper exit", c); daemon = null; covered.clear(); sendPower(); deskDone = ""; syncDesktopSoon(5000); });
  return daemon;
}
const tell = line => { const d = helperDaemon(); if (d) d.stdin.write(line + "\n"); };
function helperEvent(line) {
  log("helper", line);
  const [what, id, ...rest] = line.split(" ");
  if (what === "covered") {
    const n = Number(id);
    if (rest[0] === "1") covered.add(n); else covered.delete(n);
    sendPower();
  } else if (what === "picked") {
    const pickedId = libraryIdOf(rest.join(" "));
    if (!pickedId) return;
    const pd = store.state.perDisplay || {};
    if (pd[id]) store.command({ type: "display", id, scene: pickedId });
    else if (store.state.scene !== pickedId) store.command({ type: "scene", id: pickedId });
    log("picked in Wallpaper settings", id, pickedId);
  } else if (what === "restored") tidySoon();
}

// pictures Livepane put up in older versions: give each screen (and each Space, as you visit it) its earlier picture back
// When that earlier picture is gone (deleted since), the screen gets the Pictures › Livepane picture of the animation it shows.
// Once no screen or Space uses an old still any more, the old stills are deleted.
function retireOldStills() {
  if (!OLD_STILLS().some(p => fs.existsSync(p))) return;
  const prev = loadExtra().prevWallpapers || {};
  for (const p of OLD_STILLS()) tell(`ours ${p}`);
  const usable = p => p && !OLD_STILLS().some(o => p.startsWith(o)) && fs.existsSync(p);
  const own = id => { const f = path.join(LIBRARY(), libName(sceneFor(store.state, id === "0" ? null : id))); return store.state.inWallpaper && fs.existsSync(f) ? f : null; };
  const ids = new Set(["0", ...Object.keys(prev), ...screen.getAllDisplays().map(d => String(d.id))]);
  const first = Object.values(prev).find(usable);
  for (const id of ids) {
    const p = usable(prev[id]) ? prev[id] : id === "0" && first ? first : own(id);   // screens it never saw get the main screen's
    if (p) tell(`restore ${id} ${p}`);
  }
  tidySoon(3000);
}
async function dropOldStillsIfUnused() {
  const left = OLD_STILLS().filter(p => fs.existsSync(p));
  if (!left.length) return;
  const n = await runHelper(["uses", ...left]);
  if (n !== "0") { log("old stills still on", n, "screens or Spaces"); return; }
  for (const p of left) { try { fs.rmSync(p, { recursive: true, force: true }); } catch {} }
  log("old stills deleted");
}
let tidyTimer = null;
function tidySoon(ms = 5000) {
  if (SANDBOXED) return;
  clearTimeout(tidyTimer);
  tidyTimer = setTimeout(async () => {
    // Livepane's pictures never belong in Your Photos: the old stills, and its own folder's pictures when put up for you
    const n = await runHelper(["tidy", ...OLD_STILLS(), LIBRARY() + "/"]);
    if (n && n !== "0") log("removed from Your Photos:", n);
    dropOldStillsIfUnused();
  }, ms);
}

// ---------- Livepane's own section in Wallpaper settings: ~/Pictures/Livepane ----------
// One still per animation, named after it (Wallpaper settings show the file name). A still is only made again when what it
// would show changes: the animation's options, brightness, the sun scenes' place and look, or the main screen's size.
const LIB_FORMAT = 1;
const libName = id => `${entry(id).name}.jpg`;
const libraryIdOf = file => {
  if (!file.startsWith(LIBRARY() + path.sep)) return null;
  const base = path.basename(file);
  return ANIMATION_IDS.find(id => libName(id) === base) || null;
};
function libSize() {
  const d = screen.getPrimaryDisplay(), f = d.scaleFactor || 1;
  const w = Math.min(3840, Math.round(d.size.width * f));
  return { w, h: Math.round(w * d.size.height / d.size.width) };
}
function libKey(id) {
  const s = store.state, e = entry(id), z = libSize();
  const sun = e.usesSun ? [s.place && s.place.lat.toFixed(1), s.place && s.place.lon.toFixed(1), s.tuning] : null;
  return JSON.stringify([LIB_FORMAT, z.w, z.h, optionsFor(s, id), s.tuning.brightness, sun]);
}
const stillJobs = new Map();   // webContents of a hidden still window -> called once its first frame is drawn
function renderStill(id) {
  const { w: W, h: H } = libSize();
  return new Promise(resolve => {
    const w = new BrowserWindow({
      width: W, height: H, show: false, frame: false, useContentSize: true, enableLargerThanScreen: true, backgroundColor: entry(id).tone,
      webPreferences: { preload: PRELOAD, offscreen: true, contextIsolation: true, sandbox: false, backgroundThrottling: false },
    });
    const wc = w.webContents;
    let done = false;
    const finish = async () => {
      if (done) return; done = true;
      clearTimeout(timeout); stillJobs.delete(wc);
      let img = null;
      try { img = await wc.capturePage(); } catch (e) { log("still capture", id, e.message); }
      try { w.destroy(); } catch {}
      resolve(img && !img.isEmpty() ? img : null);
    };
    const timeout = setTimeout(finish, 10000);
    stillJobs.set(wc, () => setTimeout(finish, entry(id).kind === "video" ? 1200 : 400));
    wc.on("did-finish-load", () => wc.send("state", store.state));
    w.loadFile(path.join(SRC, "wallpaper.html"), { query: { display: "still", scene: id, still: "1" } });
  });
}
// The Mac's own desktop picture is only set with "Match the Mac's desktop picture" on (see syncDesktop): macOS's call for it
// (setDesktopImageURL) also turns off "Show on all Spaces" and adds the picture to Your Photos. Writing the wallpaper store
// directly instead (and restarting WallpaperAgent) was tried on 28 Nov 2026: WallpaperAgent threw the whole store away and went
// back to Apple's default picture, so don't.

// Lock with Wallpaper: start the screen saver (the picture of what is playing), and macOS locks behind it (Lock Screen › "Require password after screen saver
// begins" set to Immediately). Locking first doesn't work on macOS 26: it shows only the lock-screen picture, never starts a
// screen saver itself in time, and turns the display off about ten seconds later.
const LOCK_KEY = "Control+Alt+Command+L";
async function lockWithAnimation() {
  if (SANDBOXED) return;
  hidePanel();
  if (!store.state.saver) command({ type: "saver", on: true });   // installs it (and opens Screen Saver settings)
  const r = await runHelper(["saver-chosen"]);
  if (!r || !r.startsWith("1")) { log("lock: Livepane isn't the chosen screen saver:", r); shell.openExternal("x-apple.systempreferences:com.apple.ScreenSaver-Settings.extension"); return; }
  execFile("/usr/bin/open", ["-b", "com.apple.ScreenSaver.Engine"], err => log("lock with animation", err ? String(err) : "started"));
}

let libBusy = false, libAgain = false, libTimer = null;
function librarySoon(ms = 8000) { clearTimeout(libTimer); libTimer = setTimeout(refreshLibrary, ms); }
async function refreshLibrary() {
  if (SANDBOXED) return;
  if (libBusy) { libAgain = true; return; }
  const dir = LIBRARY(), on = !!store.state.inWallpaper;
  libBusy = true;
  try {
    const made = Object.assign({}, loadExtra().library);   // animation id -> the key its still was made with
    if (!on) {
      if (Object.keys(made).length || fs.existsSync(dir)) {
        await runHelper(["folder", "remove", dir + "/"]);
        for (const id of Object.keys(made)) { try { fs.unlinkSync(path.join(dir, made[id].file || libName(id))); } catch {} }
        try { fs.rmdirSync(dir); } catch {}   // only if nothing else is in it
        saveExtra({ library: {} });
      }
      return;
    }
    fs.mkdirSync(dir, { recursive: true });
    for (const id of ANIMATION_IDS) {
      if (!store.state.inWallpaper) break;
      const key = libKey(id), file = path.join(dir, libName(id));
      if (made[id] && made[id].key === key && fs.existsSync(file)) continue;
      const img = await renderStill(id);
      if (!img) { log("still failed", id); continue; }
      const tmp = path.join(dir, `.${id}.tmp`);
      fs.writeFileSync(tmp, img.toJPEG(90));
      fs.renameSync(tmp, file);
      made[id] = { key, file: libName(id) };
      saveExtra({ library: made });
      log("library still", id);
      if (id === store.state.scene) { saverKey = ""; saverSettingsSoon(500); }   // the screen saver shows this picture
    }
    for (const id of Object.keys(made)) if (!ANIMATION_IDS.includes(id)) {   // animations that are gone
      try { fs.unlinkSync(path.join(dir, made[id].file)); } catch {}
      delete made[id];
    }
    saveExtra({ library: made });
    if (loadExtra().libraryFolder !== dir) {   // once: show the folder in Wallpaper settings
      if (await runHelper(["folder", "add", dir + "/"]) !== null) saveExtra({ libraryFolder: dir });
    }
    tell(`watch ${dir}`);
    retireOldStills();   // now that the folder's pictures exist, they can stand in for a missing earlier picture
  } catch (e) { log("library error", e.stack || e); }
  finally {
    libBusy = false;
    if (libAgain) { libAgain = false; librarySoon(1000); }
  }
}
function applyLibrary(on) {
  if (SANDBOXED) return;
  if (applyLibrary.on === on) return;
  const first = applyLibrary.on === undefined;
  applyLibrary.on = on;
  if (!on && loadExtra().libraryFolder) saveExtra({ libraryFolder: null });
  librarySoon(first ? 6000 : 300);
}

// ---------- screen saver ----------
// Installed into ~/Library/Screen Savers only when it isn't there yet or a new build of it ships. macOS keeps the process that
// hosts screen savers (legacyScreenSaver) running for days with whatever it loaded, so the bundle isn't wiped and copied again on
// every launch, and the host is restarted after each change (see restartSaverHost).
const SAVER_SRC = () => path.join(RES(), "Livepane.saver");
const OLD_SAVER = path.join(path.dirname(SAVER_DST), "Sunpatch.saver");   // the same saver under its old name
const SAVER_BACKUP = () => path.join(app.getPath("userData"), "wallpaper-Index.backup.plist");
const openSaverSettings = () => shell.openExternal("x-apple.systempreferences:com.apple.ScreenSaver-Settings.extension");
function saverBuild() {   // which build of the saver ships with this app
  try {
    const h = crypto.createHash("sha1");
    for (const f of ["MacOS/Livepane", "Info.plist"]) h.update(fs.readFileSync(path.join(SAVER_SRC(), "Contents", f)));
    return h.digest("hex");
  } catch { return ""; }
}
function installSaver() {
  try { fs.rmSync(OLD_SAVER, { recursive: true, force: true }); } catch {}
  const build = saverBuild();
  if (build && loadExtra().saverBuild === build && fs.existsSync(path.join(SAVER_DST, "Contents", "MacOS", "Livepane"))) return false;
  try {
    fs.mkdirSync(path.dirname(SAVER_DST), { recursive: true });
    fs.rmSync(SAVER_DST, { recursive: true, force: true });
    fs.cpSync(SAVER_SRC(), SAVER_DST, { recursive: true });
    saveExtra({ saverBuild: build });
    log("saver installed", build);
    return true;
  } catch (e) { console.error("screen saver install:", e); return false; }
}
function applySaver(on) {
  if (SANDBOXED) return;
  if (on === saverOn) return;
  const byHand = saverOn !== null;
  saverOn = on;
  if (!on) { removeSaver(byHand); return; }
  if (installSaver()) restartSaverHost();
  saverKey = ""; saverSettingsSoon(0);
  if (byHand) openSaverSettings();
}
// Switched off: the saver goes, and if macOS still had it chosen, the wallpaper store's screen saver choice is dropped so macOS
// goes back to its own default (Livepane's helper keeps a copy of the store first). If that doesn't stick, Screen Saver
// settings open so another one can be picked.
async function removeSaver(byHand) {
  clearTimeout(saverTimer); saverKey = "";
  if (!byHand && !fs.existsSync(SAVER_DST) && !fs.existsSync(OLD_SAVER)) return;   // nothing left over from earlier
  const chosen = await runHelper(["saver-chosen"]);
  if (saverOn) return;   // switched on again meanwhile
  try { fs.rmSync(SAVER_DST, { recursive: true, force: true }); fs.rmSync(OLD_SAVER, { recursive: true, force: true }); } catch (e) { log("saver remove:", String(e)); }
  saveExtra({ saverBuild: null });
  restartSaverHost();
  if (chosen && chosen.startsWith("1")) {
    const r = await runHelper(["saver-reset", SAVER_BACKUP()]);
    log("saver reset:", r);
    if (r !== "ok" && byHand) openSaverSettings();
  }
}

// The host process keeps the saver it loaded (code and picture) until it quits, and macOS starts it again when it next needs a
// screen saver. So after the bundle changes it is quit, but never while a screen saver may be on screen: not while
// ScreenSaverEngine runs, the Mac is locked or asleep, or nobody has touched it for half a minute.
let hostTimer = null;
function restartSaverHost() {
  if (SANDBOXED) return;
  clearTimeout(hostTimer);
  const later = () => { hostTimer = setTimeout(restartSaverHost, 30000); };
  if (paused || powerMonitor.getSystemIdleTime() >= 30) return later();
  execFile("/usr/bin/pgrep", ["-x", "ScreenSaverEngine"], err => {
    if (!err) return later();   // a screen saver is running
    execFile("/usr/bin/pkill", ["-x", "legacyScreenSaver"], e => log("saver host", e ? "wasn't running" : "restarted"));
  });
}

// The screen saver runs in a sandbox that can't read ~/Library/Application Support, so it gets its own copy of what it needs
// inside its bundle: settings.json and still.jpg, the picture of the animation that is playing (the library still when it is
// up to date, else one drawn just for it). Changing a file in the bundle breaks its signature, so it is signed again (ad hoc,
// as built), and only when something actually changed.
let saverKey = "", saverTimer = null, saverBusy = false;
function saverSettingsSoon(ms = 3000) {
  if (SANDBOXED || !saverOn) return;
  clearTimeout(saverTimer);
  saverTimer = setTimeout(updateSaver, ms);
}
function writeIfChanged(file, buf) {
  try { if (fs.readFileSync(file).equals(buf)) return false; } catch {}
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, file);
  return true;
}
async function updateSaver() {
  if (!saverOn || !fs.existsSync(SAVER_DST)) return;
  if (saverBusy) { saverSettingsSoon(1000); return; }
  const s = store.state, scene = s.scene;
  const text = JSON.stringify({ scene, overcast: s.overcast, place: s.place, tuning: s.tuning, animOptions: s.animOptions });
  const want = libKey(scene), key = `${text}|${want}`;
  if (key === saverKey) return;
  saverBusy = true;
  try {
    const jpg = await stillFor(scene);
    if (!saverOn || !fs.existsSync(SAVER_DST)) return;
    if (store.state.scene !== scene) { saverSettingsSoon(300); return; }   // the animation changed while its still was drawn
    const res = path.join(SAVER_DST, "Contents", "Resources");
    let changed = writeIfChanged(path.join(res, "settings.json"), Buffer.from(text));
    if (jpg) changed = writeIfChanged(path.join(res, "still.jpg"), jpg) || changed;
    saverKey = jpg ? key : "";
    if (!changed) return;
    execFile("/usr/bin/codesign", ["--force", "--sign", "-", SAVER_DST], err => {
      log("saver settings", err ? "sign failed: " + err : "updated", scene);
      if (!err) restartSaverHost();
    });
  } catch (e) { log("saver settings:", String(e)); }
  finally { saverBusy = false; }
}

// The picture of an animation as it looks now: the library still when it is up to date, else one drawn just for this.
async function stillFor(scene) {
  const made = (loadExtra().library || {})[scene], libFile = path.join(LIBRARY(), libName(scene));
  if (made && made.key === libKey(scene) && fs.existsSync(libFile)) return fs.readFileSync(libFile);
  const img = await renderStill(scene);
  if (!img) { log("still failed", scene); return null; }
  return img.toJPEG(90);
}

// ---------- the Mac's own desktop picture ----------
// macOS draws its own desktop picture for a moment while switching Spaces and showing the desktop, before the wallpaper
// window. With "Match the Mac's desktop picture" on, the helper keeps it on a still of what each screen plays (in
// userData/desktop, a new file name for every look), on each Space as you switch to it, and takes it out of Your Photos again.
const DESKTOP_DIR = () => path.join(app.getPath("userData"), "desktop");
let deskTimer = null, deskBusy = false, deskDone = "";   // deskDone: what the helper was last told
function syncDesktopSoon(ms = 1500) {
  if (SANDBOXED || !store) return;
  clearTimeout(deskTimer);
  deskTimer = setTimeout(syncDesktop, ms);
}
async function syncDesktop() {
  if (SANDBOXED) return;
  if (!store.state.syncDesktop) { if (deskDone) { tell("desktop-off"); deskDone = ""; } return; }
  if (deskBusy) return syncDesktopSoon(1000);
  deskBusy = true;
  try {
    fs.mkdirSync(DESKTOP_DIR(), { recursive: true });
    const files = new Map();   // display id -> picture
    for (const d of screen.getAllDisplays()) {
      const scene = sceneFor(store.state, String(d.id));
      const file = path.join(DESKTOP_DIR(), `${scene}-${crypto.createHash("sha1").update(libKey(scene)).digest("hex").slice(0, 8)}.jpg`);
      if (!fs.existsSync(file)) {
        const jpg = await stillFor(scene);
        if (!jpg) return syncDesktopSoon(60000);
        fs.writeFileSync(file + ".tmp", jpg); fs.renameSync(file + ".tmp", file);
      }
      files.set(d.id, file);
    }
    const used = new Set(files.values());
    const lines = used.size === 1 ? [`desktop 0 ${[...used][0]}`] : ["desktop-off", ...[...files].map(([id, f]) => `desktop ${id} ${f}`)];
    const text = lines.join("\n");
    if (text === deskDone) return;
    if (!helperDaemon()) return syncDesktopSoon(10000);
    for (const l of lines) tell(l);
    deskDone = text;
    log("desktop picture", [...used].map(f => path.basename(f)).join(" "));
    // Spaces not visited since still show older pictures until you switch to them: keep the last few
    const old = fs.readdirSync(DESKTOP_DIR()).filter(f => f.endsWith(".jpg") && !used.has(path.join(DESKTOP_DIR(), f)))
      .map(f => ({ f, t: fs.statSync(path.join(DESKTOP_DIR(), f)).mtimeMs })).sort((a, b) => b.t - a.t);
    for (const { f } of old.slice(6)) { try { fs.unlinkSync(path.join(DESKTOP_DIR(), f)); } catch {} }
  } catch (e) { log("desktop picture error", e.stack || e); }
  finally { deskBusy = false; }
}

// ---------- wallpaper windows ----------
// the wall's own colour at this moment, so a window that is still loading (or being re-shown) never flashes black
function wallTone(displayId) {
  try {
    const s = store.state, e = entry(sceneFor(s, displayId != null ? String(displayId) : null));
    if (e.usesSun && s.tuning && s.tuning.wallColor) return s.tuning.wallColor;
    return e.tone;
  } catch { return "#5c5045"; }
}
function makeWall(d) {
  const { x, y, width, height } = d.bounds;
  const w = new BrowserWindow({
    x, y, width, height, type: "desktop", frame: false, show: false, focusable: false, skipTaskbar: true, hasShadow: false,
    resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, enableLargerThanScreen: true,
    roundedCorners: false, backgroundColor: wallTone(d.id),
    webPreferences: { preload: PRELOAD, backgroundThrottling: false, contextIsolation: true, sandbox: false },
  });
  w._displayId = d.id;
  w.setIgnoreMouseEvents(true);
  w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  w.loadFile(path.join(SRC, "wallpaper.html"), { query: { display: String(d.id) } });
  let shown = false;
  const show = () => { if (shown || !live(w)) return; shown = true; w.setBounds(d.bounds); w.showInactive(); log("wall shown", d.id); };
  w._show = show;
  setTimeout(show, 2500);   // in case the first frame never reports
  w.webContents.on("did-finish-load", () => { w.webContents.send("state", store.state); w.webContents.send("power", { paused: paused || covered.has(d.id), onBattery }); });
  w.on("show", () => log("wall show event", d.id));
  w.on("hide", () => log("wall hide event", d.id));
  return w;
}
function syncWalls() {
  const displays = screen.getAllDisplays(), seen = new Set();
  for (const d of displays) {
    seen.add(d.id);
    const w = walls.get(d.id);
    if (!live(w)) walls.set(d.id, makeWall(d));
    else if (JSON.stringify(w.getBounds()) !== JSON.stringify(d.bounds)) w.setBounds(d.bounds);
  }
  for (const [id, w] of walls) if (!seen.has(id)) { if (live(w)) w.destroy(); walls.delete(id); }
  if (live(settingsWin)) settingsWin.webContents.send("displays", displayList());
  librarySoon();   // the main screen's size may have changed
  syncDesktopSoon();
}
function displayList() {
  const primary = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, i) => ({ id: String(d.id), label: d.label || (d.id === primary ? "Main display" : `Display ${i + 1}`), primary: d.id === primary, w: d.size.width, h: d.size.height }));
}

// ---------- the panel ----------
function makePanel() {
  panel = new BrowserWindow({
    width: 344 + 2 * M.side, height: 720, show: false, frame: false, transparent: true, backgroundColor: "#00000000",
    resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true,
    alwaysOnTop: true, hasShadow: false, roundedCorners: false, type: "panel",
    webPreferences: { preload: PRELOAD, backgroundThrottling: false, contextIsolation: true, sandbox: false },
  });
  panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  panel.loadFile(path.join(SRC, "panel-app.html"));
  panel.on("blur", () => { if (!panel.webContents.isDevToolsOpened() && !process.env.LIVEPANE_SNAPSHOT) hidePanel(); });
  panel.webContents.on("did-finish-load", () => panel.webContents.send("state", store.state));
  if (process.env.LIVEPANE_SNAPSHOT) panel.webContents.on("console-message", (e) => console.log("[panel]", e.level, e.message, e.sourceId, e.lineNumber));
}
function placePanel() {
  const tb = tray.getBounds();
  const d = screen.getDisplayNearestPoint({ x: Math.round(tb.x + tb.width / 2), y: Math.round(tb.y + tb.height / 2) });
  const wa = d.workArea, [, ph] = panel.getSize();
  const cardW = 344, right = Math.min(wa.x + wa.width - 8, Math.round(tb.x + tb.width / 2 + cardW / 2));
  const cardX = Math.max(wa.x + 8, right - cardW);
  const x = cardX - M.side, y = wa.y + 6 - M.top;
  panel.setPosition(Math.round(x), Math.round(y));
  // where the card sits on its display, so the panel can paint the wall behind its glass
  const b = d.bounds;
  panelRect = { x: (cardX - b.x) / b.width, y: (wa.y + 6 - b.y) / b.height, w: cardW / b.width, h: (ph - M.top - M.bottom) / b.height, aspect: b.width / b.height, display: String(d.id) };
  panel.webContents.send("panel:rect", panelRect);
}
function showPanel() {
  clearTimeout(panelDrop);
  if (!live(panel)) makePanel();
  placePanel();
  panel.show(); panel.focus();
  panel.webContents.send("visible", true);
}
let panelDrop = null;
function hidePanel() {
  if (!live(panel) || !panel.isVisible()) return;
  panel.hide();
  panel.webContents.send("visible", false);
  // a hidden panel still holds a renderer (~80 MB): let it go after a while, it is made again in a moment when needed
  clearTimeout(panelDrop);
  panelDrop = setTimeout(() => { if (live(panel) && !panel.isVisible() && !SANDBOXED) { panel.destroy(); panel = null; } }, 3 * 60 * 1000);
}
function togglePanel() { if (live(panel) && panel.isVisible()) hidePanel(); else showPanel(); }

// ---------- the settings window ----------
function openSettings(section) {
  hidePanel();
  if (live(settingsWin)) { settingsWin.show(); settingsWin.focus(); app.focus({ steal: true }); if (section) settingsWin.webContents.send("section", section); return; }
  settingsWin = new BrowserWindow({
    width: 780, height: 580, minWidth: 680, minHeight: 480, show: false, title: "Livepane Settings",
    titleBarStyle: "hiddenInset", trafficLightPosition: { x: 18, y: 18 }, vibrancy: "sidebar", visualEffectState: "followWindow",
    backgroundColor: "#00000000", transparent: false, fullscreenable: false, maximizable: false,
    webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: false },
  });
  settingsWin.loadFile(path.join(SRC, "settings.html"), section ? { query: { section } } : undefined);
  settingsWin.once("ready-to-show", () => { app.dock?.show(); settingsWin.show(); settingsWin.focus(); app.focus({ steal: true }); });
  settingsWin.webContents.on("did-finish-load", () => { settingsWin.webContents.send("state", store.state); settingsWin.webContents.send("displays", displayList()); });
  settingsWin.on("closed", () => { settingsWin = null; app.dock?.hide(); });
}

function contextMenu() {
  const s = store.state;
  return Menu.buildFromTemplate([
    { label: "Open Panel", click: showPanel },
    ...(!s.follow ? [{ label: "Back to Now", click: () => command({ type: "reset" }) }] : []),
    { type: "separator" },
    { label: "Lock with Wallpaper", accelerator: LOCK_KEY, click: lockWithAnimation },
    { type: "separator" },
    { label: "Settings…", accelerator: "Command+,", click: () => openSettings() },
    { label: "Open at Login", type: "checkbox", checked: !!s.launchAtLogin, click: (i) => setLogin(i.checked) },
    { type: "separator" },
    { label: "Quit Livepane", accelerator: "Command+Q", click: () => app.quit() },
  ]);
}
function appMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "Livepane", submenu: [
      { label: "About Livepane", click: () => openSettings("about") },
      { type: "separator" },
      { label: "Settings…", accelerator: "Command+,", click: () => openSettings() },
      { type: "separator" },
      { role: "hide" }, { role: "hideOthers" },
      { type: "separator" },
      { label: "Quit Livepane", accelerator: "Command+Q", click: () => app.quit() },
    ] },
    { role: "editMenu" },
    { label: "Window", submenu: [{ role: "close" }, { role: "minimize" }] },
  ]));
}
function setLogin(on) {
  if (!SANDBOXED) try { app.setLoginItemSettings({ openAtLogin: on }); } catch {}
  store.command({ type: "launchAtLogin", on });
}

// ---------- commands ----------
const nowMinute = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60; };
function command(cmd) {
  if (!cmd || typeof cmd.type !== "string") return;
  if (cmd.type === "launchAtLogin") return setLogin(!!cmd.on);
  // turning Overcast by hand takes over from the live weather
  if (cmd.type === "overcast" && store.state.weather.auto) store.command({ type: "weather", patch: { auto: false } });
  store.command(cmd, nowMinute());
  if (cmd.type === "weather" && cmd.patch && ("auto" in cmd.patch || "threshold" in cmd.patch)) checkWeather(true);
  if (cmd.type === "rotation" && cmd.patch && "mode" in cmd.patch) store.command({ type: "rotation", patch: { at: Date.now() } });
}

// ---------- live weather: overcast from the real cloud cover ----------
let weatherTimer = null, lastWeatherKey = "";
async function checkWeather(force) {
  const s = store.state, w = s.weather;
  if (!w.auto || !s.place) return;
  const lat = s.place.lat.toFixed(2), lon = s.place.lon.toFixed(2), key = `${lat},${lon}`;   // only the rounded coordinates leave the Mac
  if (!force && key === lastWeatherKey && w.at && Date.now() - w.at < 25 * 60 * 1000) return;
  lastWeatherKey = key;
  try {
    const r = await net.fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=cloud_cover`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json(), cloud = j && j.current && typeof j.current.cloud_cover === "number" ? j.current.cloud_cover : null;
    if (cloud == null) throw new Error("no cloud cover in the answer");
    store.command({ type: "weather", patch: { cloud, at: Date.now(), error: null } });
    const want = cloud >= store.state.weather.threshold;
    if (store.state.weather.auto && want !== store.state.overcast) store.command({ type: "overcast", on: want });
    log("weather", key, cloud);
  } catch (e) {
    store.command({ type: "weather", patch: { error: String(e.message || e), at: Date.now() } });
    log("weather error", e.message || e);
  }
}

// ---------- scene rotation ----------
function rotate() {
  const s = store.state, r = s.rotation;
  const pool = (r.scenes && r.scenes.length ? r.scenes : ANIMATION_IDS).filter(id => ANIMATION_IDS.includes(id));
  if (!pool.length) return;
  let next;
  if (r.shuffle && pool.length > 1) { do next = pool[Math.floor(Math.random() * pool.length)]; while (next === s.scene); }
  else { const i = pool.indexOf(s.scene); next = pool[(i + 1) % pool.length]; }
  store.command({ type: "scene", id: next });
  store.command({ type: "rotation", patch: { at: Date.now() } });
  log("rotate", next);
}
function checkRotation() {
  const r = store.state.rotation;
  if (r.mode !== "hourly" && r.mode !== "daily") return;
  const now = new Date(), at = new Date(r.at || 0);
  const due = r.mode === "hourly"
    ? now.getHours() !== at.getHours() || now - at > 3600e3
    : now.toDateString() !== at.toDateString();
  if (due) rotate();
}

// ---------- start ----------
app.whenReady().then(() => {
  if (process.platform === "darwin") app.dock?.hide();
  migrateFromSunpatch();
  const saved = load();
  let lastLook = "";
  store = new Store(saved, s => {
    broadcast(); save();
    applySaver(!!s.saver);
    saverSettingsSoon();
    syncDesktopSoon();
    applyLibrary(!!s.inWallpaper);
    const look = JSON.stringify([s.place && s.place.lat, s.place && s.place.lon, s.tuning, s.animOptions]);   // what the library stills show
    if (look !== lastLook && !s.dragging) { if (lastLook) librarySoon(); lastLook = look; }
    const wk = `${s.weather.auto}|${s.place && s.place.lat}|${s.place && s.place.lon}`;
    if (wk !== checkWeather.k) { checkWeather.k = wk; setTimeout(() => checkWeather(false), 50); }
  });
  if (!store.state.place) {
    const p = guessPlace(Intl.DateTimeFormat().resolvedOptions().timeZone);
    store.state.place = { name: p.name, country: p.country, lat: p.lat, lon: p.lon };
    save();
  }

  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === "geolocation"));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === "geolocation");

  ipcMain.handle("state:get", () => store.state);
  ipcMain.on("cmd", (e, cmd) => command(cmd));
  ipcMain.on("panel:resize", (e, h) => {
    if (!live(panel)) return;
    const want = Math.round(h + M.top + M.bottom);
    if (Math.abs(panel.getSize()[1] - want) > 1) { panel.setSize(344 + 2 * M.side, want); if (panel.isVisible()) placePanel(); }
  });
  ipcMain.on("panel:hide", hidePanel);
  ipcMain.handle("panel:rect", () => panelRect);
  ipcMain.handle("panel:visible", () => live(panel) && panel.isVisible());
  ipcMain.on("open-url", (e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
  ipcMain.handle("saver:chosen", async () => { const r = await runHelper(["saver-chosen"]); return r === null ? null : r.startsWith("1"); });
  ipcMain.on("saver:lock", lockWithAnimation);
  ipcMain.on("saver:settings", () => shell.openExternal("x-apple.systempreferences:com.apple.ScreenSaver-Settings.extension"));
  ipcMain.on("settings:open", (e, section) => openSettings(section));
  ipcMain.handle("displays:get", () => displayList());
  ipcMain.handle("app:info", () => ({ version: app.getVersion(), electron: process.versions.electron }));
  ipcMain.on("app:quit", () => app.quit());
  ipcMain.on("weather:refresh", () => checkWeather(true));
  ipcMain.on("rotation:now", () => rotate());
  ipcMain.on("wall:painted", e => {
    for (const w of walls.values()) if (live(w) && w.webContents === e.sender) w._show();
    const job = stillJobs.get(e.sender); if (job) job();
  });
  ipcMain.on("wall:debug", (e, msg) => log("wall", msg));

  const icon = nativeImage.createFromPath(path.join(ASSETS, "trayTemplate.png"));
  icon.setTemplateImage(true);
  tray = new Tray(icon);
  tray.setToolTip("Livepane");
  tray.on("click", togglePanel);
  tray.on("right-click", () => tray.popUpContextMenu(contextMenu()));
  appMenu();

  makePanel();
  syncWalls();
  applySaver(!!store.state.saver);
  // Login items belong to the bundle id: after an id change (0.1.0) or a reinstall, register again if the setting is on.
  if (!SANDBOXED && store.state.launchAtLogin) {
    try { if (app.getLoginItemSettings().status === "not-registered") app.setLoginItemSettings({ openAtLogin: true }); } catch {}
  }
  helperDaemon();
  retireOldStills();
  applyLibrary(!!store.state.inWallpaper);
  screen.on("display-added", syncWalls);
  screen.on("display-removed", syncWalls);
  screen.on("display-metrics-changed", syncWalls);

  const pause = p => { paused = p; sendPower(); log("pause", p); };
  onBattery = powerMonitor.isOnBatteryPower?.() || false;
  powerMonitor.on("on-battery", () => { onBattery = true; sendPower(); });
  powerMonitor.on("on-ac", () => { onBattery = false; sendPower(); });
  powerMonitor.on("suspend", () => pause(true));
  powerMonitor.on("resume", () => { pause(false); syncWalls(); checkWeather(false); checkRotation(); });
  powerMonitor.on("lock-screen", () => pause(true));
  if (!SANDBOXED && !globalShortcut.register(LOCK_KEY, lockWithAnimation)) log("shortcut taken:", LOCK_KEY);   // works from any app
  app.on("will-quit", () => globalShortcut.unregisterAll());
  powerMonitor.on("unlock-screen", () => pause(false));

  weatherTimer = setInterval(() => checkWeather(false), 30 * 60 * 1000);
  if (store.state.rotation.mode === "login") setTimeout(rotate, 1500);
  setInterval(checkRotation, 60 * 1000); setTimeout(checkRotation, 3000);

  if (!saved.place) setTimeout(showPanel, 600);   // first launch: show what it does


  // self-test: LIVEPANE_SNAPSHOT=<folder> [LIVEPANE_SNAPSHOT_SCENE=<animation id>] saves pictures of the app's own windows, then quits
  const snap = process.env.LIVEPANE_SNAPSHOT;
  if (snap) {
    if (process.env.LIVEPANE_SNAPSHOT_SCENE) store.command({ type: "scene", id: process.env.LIVEPANE_SNAPSHOT_SCENE });
    if (process.env.LIVEPANE_SNAPSHOT_OPTS) store.command({ type: "animOption", id: store.state.scene, patch: JSON.parse(process.env.LIVEPANE_SNAPSHOT_OPTS) });   // e.g. '{"look":"night"}'
    if (process.env.LIVEPANE_SNAPSHOT_PANEL !== "0") setTimeout(showPanel, 800);
    if (process.env.LIVEPANE_SNAPSHOT_SETTINGS) setTimeout(() => openSettings(process.env.LIVEPANE_SNAPSHOT_SETTINGS), 1200);
    setTimeout(async () => {
      try {
        fs.mkdirSync(snap, { recursive: true });
        const w = [...walls.values()][0];
        if (w) fs.writeFileSync(path.join(snap, "wall.png"), (await w.webContents.capturePage()).toPNG());
        if (panel) fs.writeFileSync(path.join(snap, "panel.png"), (await panel.webContents.capturePage()).toPNG());
        if (live(settingsWin)) fs.writeFileSync(path.join(snap, "settings.png"), (await settingsWin.webContents.capturePage()).toPNG());
        fs.writeFileSync(path.join(snap, "info.json"), JSON.stringify({ visible: panel?.isVisible(), walls: walls.size, panel: panel?.getBounds(), tray: tray.getBounds(), state: store.state }, null, 2));
      } catch (e) { fs.writeFileSync(path.join(snap, "error.txt"), String(e.stack || e)); }
      app.quit();
    }, +process.env.LIVEPANE_SNAPSHOT_WAIT || 5000);
  }
});

app.on("before-quit", () => { if (daemon) { try { daemon.stdin.end(); } catch {} } });
app.on("second-instance", showPanel);
app.on("window-all-closed", e => e.preventDefault?.());
