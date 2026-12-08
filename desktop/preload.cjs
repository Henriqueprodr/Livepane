// The small bridge between the app's windows and its main process.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("native", {
  getState: () => ipcRenderer.invoke("state:get"),
  onState: cb => ipcRenderer.on("state", (_e, s) => cb(s)),
  command: cmd => ipcRenderer.send("cmd", cmd),
  resize: h => ipcRenderer.send("panel:resize", h),
  hide: () => ipcRenderer.send("panel:hide"),
  getRect: () => ipcRenderer.invoke("panel:rect"),
  onRect: cb => ipcRenderer.on("panel:rect", (_e, r) => cb(r)),
  onVisible: cb => ipcRenderer.on("visible", (_e, v) => cb(v)),
  isVisible: () => ipcRenderer.invoke("panel:visible"),
  onPower: cb => ipcRenderer.on("power", (_e, p) => cb(p)),
  painted: () => ipcRenderer.send("wall:painted"),
  debug: msg => ipcRenderer.send("wall:debug", String(msg)),
  openSettings: section => ipcRenderer.send("settings:open", section),
  onSection: cb => ipcRenderer.on("section", (_e, s) => cb(s)),
  getDisplays: () => ipcRenderer.invoke("displays:get"),
  onDisplays: cb => ipcRenderer.on("displays", (_e, d) => cb(d)),
  appInfo: () => ipcRenderer.invoke("app:info"),
  quit: () => ipcRenderer.send("app:quit"),
  refreshWeather: () => ipcRenderer.send("weather:refresh"),
  rotateNow: () => ipcRenderer.send("rotation:now"),
  openURL: url => ipcRenderer.send("open-url", url),
  saverChosen: () => ipcRenderer.invoke("saver:chosen"),
  openSaverSettings: () => ipcRenderer.send("saver:settings"),
  lockWithAnimation: () => ipcRenderer.send("saver:lock"),
});
