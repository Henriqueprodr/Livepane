// Runs inside the Mac app.
import { mountPanel } from "./panel.js";
const n = window.native;
let state = await n.getState(), rect = await n.getRect(), shown = true;
const subs = [];
const host = {
  get state() { return state; },
  isShown: () => shown,
  onState(cb) { subs.push(cb); },
  command: cmd => n.command(cmd),
  isApp: true,
  openSettings: section => n.openSettings(section),
  backdropRect: () => rect,
  resize: h => n.resize(h),
  locate() {
    return new Promise(res => {
      if (!navigator.geolocation) return res(null);
      navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lon: p.coords.longitude }), () => res(null), { timeout: 12000, maximumAge: 3600e3 });
    });
  },
};
n.onState(s => { state = s; subs.forEach(f => f(s)); });
n.onRect(r => { rect = r; });
const ui = mountPanel(document.getElementById("root"), host);
const show = v => { shown = v; document.body.classList.toggle("shown", v); if (!v) ui.closePicker(); else { ui.paint(true); ui.resume(); } };
// The panel window loads hidden (it is made at launch, then shown from the menu bar): start from its real visibility, or
// its preview would animate in the hidden window until it is first opened and closed.
let told = false;
n.onVisible(v => { told = true; show(v); });
const visibleNow = n.isVisible ? await n.isVisible() : true;
if (!told) show(visibleNow);
addEventListener("keydown", e => {
  if (e.key === "Escape" && !document.querySelector(".panel.picking")) n.hide();
  if (e.key === "," && e.metaKey) { e.preventDefault(); n.openSettings(); }
});
