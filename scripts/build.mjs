// Build: 1) dist/ — the app's screens as static files (a browser preview of the wallpaper and its panel),
//        2) release/ — the Mac app, Livepane.app, packaged with Electron from desktop/ and signed for this computer.
// `npm run build -- --web-only` (or LIVEPANE_WEB_ONLY=1) skips the Mac app.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src"), DESKTOP = path.join(ROOT, "desktop");
const webOnly = process.argv.includes("--web-only") || process.env.LIVEPANE_WEB_ONLY === "1";
const APP_ONLY = /^(wallpaper|panel-app)\.html$|^app-(wallpaper|panel)\.js$|^saver-main\.js$|^settings\.(html|js|css)$/;   // pages that only run inside the Mac app

function copyDir(from, to, skip) {
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from)) if (!skip || !skip.test(f)) fs.cpSync(path.join(from, f), path.join(to, f), { recursive: true });
}

// 1) static preview
copyDir(SRC, path.join(ROOT, "dist"), APP_ONLY);
console.log("✓ dist/ (preview)");
if (webOnly || process.platform !== "darwin") process.exit(0);

// 2) the Mac app
copyDir(SRC, path.join(DESKTOP, "web"), /^index\.html$|^saver-main\.js$|^legal$|^fonts$/);

// 2a) the screen saver: its page as one self-contained file (no module loading inside the screen saver), and the bundle
// (a small bundler: it follows `import { a, b } from "./x.js"` / "../y.js" between the source files and turns `export function |
// const | class | let` into a module object, which is all the shared code uses)
function bundle(entry) {
  const order = [], seen = new Set();
  const IMPORT = /^import\s+\{([^}]*)\}\s+from\s+"(\.{1,2}\/[\w./-]+)";/gm;
  const resolve = (from, spec) => path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  const visit = f => {
    if (seen.has(f)) return; seen.add(f);
    const code = fs.readFileSync(path.join(SRC, f), "utf8");
    for (const m of code.matchAll(IMPORT)) visit(resolve(f, m[2]));
    order.push(f);
  };
  visit(entry);
  return order.map(f => {
    let code = fs.readFileSync(path.join(SRC, f), "utf8"), names = [];
    code = code.replace(IMPORT, (_, list, from) => `const {${list.replace(/\bas\b/g, ":")}} = __m[${JSON.stringify(resolve(f, from))}];`);
    code = code.replace(/^export\s+(function|const|class|let)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
    if (/^\s*(import|export)\s/m.test(code)) throw new Error(`bundle: ${f} has an import or export the screen-saver bundler can't follow`);
    return `__m[${JSON.stringify(f)}] = (() => {\n${code}\nreturn { ${names.join(", ")} };\n})();`;
  }).join("\n");
}

// every animation in the catalog has a way to be drawn (a missing one would show the default instead, quietly)
{
  const { CATALOG } = await import(pathToFileURL(path.join(SRC, "animations", "catalog.js")).href);
  const kinds = fs.readFileSync(path.join(SRC, "animations", "kinds.js"), "utf8");
  for (const a of CATALOG) {
    if (a.kind === "sunwall") continue;
    if (!new RegExp(`\\b${a.id}:`).test(kinds)) throw new Error(`animation ${a.id} (${a.kind}) has no source in animations/kinds.js`);
  }
  console.log(`✓ ${CATALOG.length} animations`);
}
const NATIVE = path.join(DESKTOP, "native"), BUILT = path.join(DESKTOP, "build");
// The one place the version lives is desktop/package.json; the app and its screen saver both take it from there.
const VERSION = JSON.parse(fs.readFileSync(path.join(DESKTOP, "package.json"), "utf8")).version;
const APP_ID = "io.github.henriqueprodr.livepane", SAVER_ID = `${APP_ID}.saver`;
fs.rmSync(BUILT, { recursive: true, force: true }); fs.mkdirSync(BUILT, { recursive: true });
const saverHtml = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}body{position:relative}</style></head>
<body><script>window.LIVEPANE_SETTINGS = window.LIVEPANE_SETTINGS || null;</script>
<script>(() => { const __m = {};\n${bundle("saver-main.js")}\n})();</script></body></html>`;
const saver = path.join(BUILT, "Livepane.saver"), sc = path.join(saver, "Contents");
fs.mkdirSync(path.join(sc, "MacOS"), { recursive: true }); fs.mkdirSync(path.join(sc, "Resources"), { recursive: true });
fs.writeFileSync(path.join(sc, "Resources", "saver.html"), saverHtml);
fs.cpSync(path.join(SRC, "animations", "media"), path.join(sc, "Resources", "animations", "media"), { recursive: true });   // the page is loaded as a file, so it finds these beside it
fs.writeFileSync(path.join(sc, "Info.plist"), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleDevelopmentRegion</key><string>en</string>
<key>CFBundleExecutable</key><string>Livepane</string>
<key>CFBundleIdentifier</key><string>${SAVER_ID}</string>
<key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
<key>CFBundleName</key><string>Livepane</string>
<key>CFBundlePackageType</key><string>BNDL</string>
<key>CFBundleShortVersionString</key><string>${VERSION}</string>
<key>CFBundleVersion</key><string>${VERSION}</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSPrincipalClass</key><string>LivepaneSaverView</string>
</dict></plist>`);
const swiftc = (args) => execFileSync("xcrun", ["swiftc", ...args], { stdio: "inherit" });
const slices = [];
for (const a of ["arm64", "x86_64"]) {
  const o = path.join(BUILT, `saver-${a}`);
  // a loadable bundle (MH_BUNDLE), as screen savers must be: built as a dylib, Screen Saver settings doesn't list it at all
  swiftc(["-O", "-module-name", "LivepaneSaver", "-emit-executable", "-Xlinker", "-bundle", "-target", `${a}-apple-macos13.0`,
    "-framework", "ScreenSaver", "-framework", "WebKit", path.join(NATIVE, "LivepaneSaver.swift"), "-o", o]);
  slices.push(o);
}
execFileSync("lipo", ["-create", ...slices, "-output", path.join(sc, "MacOS", "Livepane")]);
execFileSync("codesign", ["--force", "--sign", "-", saver], { stdio: "inherit" });
swiftc(["-O", "-target", `${process.arch === "arm64" ? "arm64" : "x86_64"}-apple-macos13.0`, path.join(NATIVE, "desktop-picture.swift"), "-o", path.join(BUILT, "desktop-picture")]);
console.log("✓ screen saver and lock-screen helper");
if (!fs.existsSync(path.join(DESKTOP, "node_modules", "@electron", "packager"))) {
  execFileSync("npm", ["install", "--no-audit", "--no-fund"], { cwd: DESKTOP, stdio: "inherit" });
}
const { packager } = await import(pathToFileURL(path.join(DESKTOP, "node_modules", "@electron", "packager", "dist", "index.js")).href);
const out = path.join(ROOT, "release");
const arch = process.arch === "arm64" ? "arm64" : "x64";
const [appDir] = await packager({
  dir: DESKTOP, out, overwrite: true, platform: "darwin", arch, asar: true, prune: true,
  name: "Livepane", executableName: "Livepane", appBundleId: APP_ID, appCategoryType: "public.app-category.lifestyle",
  appVersion: VERSION, buildVersion: VERSION,
  icon: path.join(DESKTOP, "assets", "icon.icns"),
  ignore: [/^\/assets\/icon\.iconset($|\/)/, /^\/assets\/icon-1024\.png$/, /^\/make-icons\.swift$/, /^\/native($|\/)/, /^\/build($|\/)/, /\.DS_Store$/],
  extraResource: [saver, path.join(BUILT, "desktop-picture")],
  extendInfo: {
    LSUIElement: true,
    NSLocationUsageDescription: "Livepane uses your location to follow the sun where you are.",
    NSLocationWhenInUseUsageDescription: "Livepane uses your location to follow the sun where you are.",
    NSHumanReadableCopyright: "© 2026 Henrique Rodrigues. MIT License.",
  },
  quiet: true,
});
const appBundle = path.join(appDir, "Livepane.app");
try { execFileSync("codesign", ["--force", "--deep", "--sign", "-", appBundle], { stdio: "inherit" }); } catch (e) { console.warn("codesign skipped:", e.message); }
console.log("✓ " + path.relative(ROOT, appBundle));
