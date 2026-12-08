// Livepane's native helper, for what Electron can't do: the Mac's desktop picture, its Wallpaper settings and whether the
// wallpaper can be seen at all.
//
// Every picture an app hands to macOS is added to System Settings → Wallpaper → "Your Photos". So Livepane's pictures live in a
// folder (~/Pictures/Livepane), shown as its own section in Wallpaper settings (choosing one there also switches the live
// wallpaper to it), and whenever Livepane sets one of them itself (so the lock screen shows the animation that is playing) it
// removes the "Your Photos" entry again straight after, with tidy.
//
//   desktop-picture get-all                      prints "<display id>\t<path>" for every screen
//   desktop-picture set <path> [id]              uses <path> on every screen, or only on the screen with that display id
//   desktop-picture tidy <text>...               removes "Your Photos" entries whose file path contains one of the texts
//                                                (Livepane's old stills); prints how many
//   desktop-picture folder add|remove <path>     shows (or stops showing) a folder as its own section in Wallpaper settings
//   desktop-picture uses <text>...               prints how many screens and Spaces still have a picture whose path contains one
//                                                of the texts (read from the Wallpaper settings' own store)
//   desktop-picture saver-chosen                 prints "1" if Livepane is the screen saver macOS starts, else "0" (then its provider)
//   desktop-picture saver-reset <backup>         stops macOS starting Livepane's screen saver: copies the wallpaper store to
//                                                <backup>, drops its "Idle" choices that name Livepane (macOS then uses its own
//                                                default) and restarts WallpaperAgent; prints "ok" or "failed"
//   desktop-picture serve                        stays running, reading commands from stdin (one per line) and printing events:
//       restore <id> <path>     put <path> back on a screen (id 0 = every screen) whenever it still shows one of Livepane's old
//                               stills; macOS keeps a picture per Space, so this happens again on each Space as you switch to it
//       ours <text>             a path containing <text> is one of those old stills
//       watch <folder>          print "picked <id> <path>" when a screen's picture becomes a file in <folder>
//       desktop <id> <path>     keep <path> as the desktop picture of a screen (id 0 = every screen), on every Space as you
//                               switch to it, and take it out of "Your Photos" each time; "desktop-off" stops
//     and on its own prints "covered <id> 1|0" when other windows cover (almost) all of a screen, or stop doing so, so the
//     wallpaper can stop drawing while nobody can see it. Exits when stdin closes.
import AppKit

func displayID(_ s: NSScreen) -> UInt32 {
    (s.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber)?.uint32Value ?? 0
}
func say(_ line: String) { print(line); fflush(stdout) }
func warn(_ line: String) { FileHandle.standardError.write((line + "\n").data(using: .utf8)!) }

@discardableResult
func setPicture(_ path: String, on id: UInt32) -> Bool {
    let url = URL(fileURLWithPath: path)
    var ok = true
    for s in NSScreen.screens where id == 0 || displayID(s) == id {
        if NSWorkspace.shared.desktopImageURL(for: s) == url { continue }
        do {
            try NSWorkspace.shared.setDesktopImageURL(url, for: s, options: [
                .imageScaling: NSImageScaling.scaleProportionallyUpOrDown.rawValue, .allowClipping: true])
        } catch { ok = false; warn("\(error)") }
    }
    return ok
}

// ---------- Wallpaper settings' own lists ----------
// The Wallpaper settings keep "Your Photos" and the added folders in the image extension's preferences, each entry a small
// property list: { originalURL: { relative: "file://…" }, copyURL (its own copy), dateAdded, id (folders) }.
let wallpaperPrefs = NSHomeDirectory() + "/Library/Containers/com.apple.wallpaper.extension.image/Data/Library/Preferences/com.apple.wallpaper.extension.image" as CFString
func entries(_ key: String) -> [Data]? { CFPreferencesCopyAppValue(key as CFString, wallpaperPrefs) as? [Data] }
func info(_ d: Data) -> [String: Any]? { try? PropertyListSerialization.propertyList(from: d, format: nil) as? [String: Any] }
func fileURL(_ o: [String: Any], _ key: String) -> URL? {
    guard let s = (o[key] as? [String: Any])?["relative"] as? String else { return nil }
    return URL(string: s)
}
func store(_ key: String, _ list: [Data]) {
    CFPreferencesSetAppValue(key as CFString, list as CFArray, wallpaperPrefs)
    CFPreferencesAppSynchronize(wallpaperPrefs)
    // the extension holds its own copy of the lists while it runs; macOS starts it again the next time it is needed
    let p = Process(); p.executableURL = URL(fileURLWithPath: "/usr/bin/killall"); p.arguments = ["WallpaperImageExtension"]
    p.standardError = FileHandle.nullDevice
    try? p.run(); p.waitUntilExit()
}

func tidy(_ texts: [String]) -> Int {
    guard !texts.isEmpty, let list = entries("ChoiceRequests.ImageFiles") else { return 0 }
    var keep: [Data] = [], gone = 0
    for d in list {
        if let o = info(d), let u = fileURL(o, "originalURL"), texts.contains(where: { u.path.contains($0) }) {
            gone += 1
            // its copy can go too once the picture itself is gone (while it exists, a Space may still be showing it)
            if !FileManager.default.fileExists(atPath: u.path), let c = fileURL(o, "copyURL"), c.path.contains("/com.apple.wallpaper.extension.image/") {
                try? FileManager.default.removeItem(at: c)
            }
            continue
        }
        keep.append(d)
    }
    if gone > 0 { store("ChoiceRequests.ImageFiles", keep) }
    return gone
}

func folder(add: Bool, _ path: String) -> Bool {
    let want = URL(fileURLWithPath: path, isDirectory: true).standardizedFileURL
    let list = entries("ChoiceRequests.ImageFolders") ?? []
    let same = { (d: Data) -> Bool in
        guard let o = info(d), let u = fileURL(o, "originalURL") else { return false }
        return u.standardizedFileURL.path == want.path
    }
    if add {
        if list.contains(where: same) { return true }
        let item: [String: Any] = ["id": UUID().uuidString, "dateAdded": Date(), "originalURL": ["relative": want.absoluteString]]
        guard let d = try? PropertyListSerialization.data(fromPropertyList: item, format: .binary, options: 0) else { return false }
        store("ChoiceRequests.ImageFolders", list + [d])
    } else {
        let keep = list.filter { !same($0) }
        if keep.count != list.count { store("ChoiceRequests.ImageFolders", keep) }
    }
    return true
}

// Every picture macOS has on a screen or Space, from the wallpaper store (each choice holds a small property list with its url).
func picturesInUse() -> [String] {
    let file = NSHomeDirectory() + "/Library/Application Support/com.apple.wallpaper/Store/Index.plist"
    guard let d = FileManager.default.contents(atPath: file), let root = try? PropertyListSerialization.propertyList(from: d, format: nil) else { return [] }
    var out: [String] = []
    func walk(_ v: Any) {
        if let dict = v as? [String: Any] {
            if dict["Provider"] != nil, let c = dict["Configuration"] as? Data, !c.isEmpty, let o = info(c), let u = fileURL(o, "url") { out.append(u.path) }
            for x in dict.values { walk(x) }
        } else if let list = v as? [Any] { for x in list { walk(x) } }
    }
    walk(root)
    return out
}

// Which screen saver macOS starts (the wallpaper store's "Idle" choice for all screens): prints "1" when it is Livepane's,
// else "0", then a tab and the choice's provider (e.g. com.apple.wallpaper.choice.sequoia for Apple's aerials).
func saverChosen() -> String {
    let file = NSHomeDirectory() + "/Library/Application Support/com.apple.wallpaper/Store/Index.plist"
    guard let d = FileManager.default.contents(atPath: file),
          let root = try? PropertyListSerialization.propertyList(from: d, format: nil) as? [String: Any],
          let all = root["AllSpacesAndDisplays"] as? [String: Any], let idle = all["Idle"] as? [String: Any] else { return "0\t" }
    var provider = "", found = false
    func walk(_ v: Any) {
        if let s = v as? String { if s.contains("Livepane") { found = true } }
        else if let data = v as? Data, !data.isEmpty, let o = try? PropertyListSerialization.propertyList(from: data, format: nil) { walk(o) }
        else if let dict = v as? [String: Any] {
            if provider.isEmpty, let p = dict["Provider"] as? String { provider = p }
            for x in dict.values { walk(x) }
        } else if let list = v as? [Any] { for x in list { walk(x) } }
        else if let u = v as? URL, u.path.contains("Livepane") { found = true }
    }
    walk(idle)
    return "\(found ? 1 : 0)\t\(provider)"
}

// Stops macOS starting Livepane's screen saver once it is switched off. Only the "Idle" choices (the screen saver) that name
// Livepane are dropped from the wallpaper store; every "Desktop" choice and "Type" (Show on all Spaces) stays exactly as it was.
// With no Idle choice, WallpaperAgent falls back to Apple's default screen saver.
let wallpaperStore = NSHomeDirectory() + "/Library/Application Support/com.apple.wallpaper/Store/Index.plist"
func mentionsLivepane(_ v: Any) -> Bool {
    if let s = v as? String { return s.contains("Livepane.saver") }
    if let data = v as? Data, !data.isEmpty, let o = try? PropertyListSerialization.propertyList(from: data, format: nil) { return mentionsLivepane(o) }
    if let dict = v as? [String: Any] { return dict.values.contains(where: mentionsLivepane) }
    if let list = v as? [Any] { return list.contains(where: mentionsLivepane) }
    if let u = v as? URL { return u.path.contains("Livepane.saver") }
    return false
}
func dropLivepaneIdle(_ v: Any, _ dropped: inout Int) -> Any {
    if var dict = v as? [String: Any] {
        for (k, x) in dict {
            if k == "Idle", mentionsLivepane(x) { dict.removeValue(forKey: k); dropped += 1 }
            else if x is [String: Any] { dict[k] = dropLivepaneIdle(x, &dropped) }
        }
        return dict
    }
    return v
}
// Writes the wallpaper store and restarts WallpaperAgent, which reads it again as it starts. The agent may write its own copy
// back as it quits, so a change that didn't stick is made once more. The store is copied to <backup> first, unless a copy is there.
func rewriteStore(backup: String, keepBackup: Bool, _ change: ([String: Any]) -> [String: Any]?, done: () -> Bool) -> Bool {
    for attempt in 0..<2 {
        guard let d = FileManager.default.contents(atPath: wallpaperStore),
              let root = try? PropertyListSerialization.propertyList(from: d, format: nil) as? [String: Any] else { warn("can't read the wallpaper store"); return false }
        guard let out = change(root) else { return true }   // nothing to change
        if attempt == 0 && !(keepBackup && FileManager.default.fileExists(atPath: backup)) {
            try? FileManager.default.removeItem(atPath: backup)
            do { try d.write(to: URL(fileURLWithPath: backup)) } catch { warn("backup: \(error)"); return false }
        }
        guard let data = try? PropertyListSerialization.data(fromPropertyList: out, format: .binary, options: 0) else { return false }
        do { try data.write(to: URL(fileURLWithPath: wallpaperStore), options: .atomic) } catch { warn("write: \(error)"); return false }
        let p = Process(); p.executableURL = URL(fileURLWithPath: "/usr/bin/killall"); p.arguments = ["WallpaperAgent"]
        p.standardError = FileHandle.nullDevice
        try? p.run(); p.waitUntilExit()
        for _ in 0..<10 { Thread.sleep(forTimeInterval: 0.5); if done() { return true } }
    }
    return done()
}
func saverReset(backup: String) -> Bool {
    func storeNamesLivepane() -> Bool? {
        guard let d = FileManager.default.contents(atPath: wallpaperStore),
              let root = try? PropertyListSerialization.propertyList(from: d, format: nil) as? [String: Any] else { return nil }
        var n = 0
        _ = dropLivepaneIdle(root, &n)
        return n > 0
    }
    return rewriteStore(backup: backup, keepBackup: false, { root in
        var dropped = 0
        let out = dropLivepaneIdle(root, &dropped)
        return dropped == 0 ? nil : out as? [String: Any]
    }, done: { storeNamesLivepane() == false })
}

// ---------- is the wallpaper covered? ----------
// How much of each screen's usable area (without the menu bar and the Dock) ordinary windows cover, from where they are.
// Reading window positions needs no permission. Sampled on a grid: exact enough, and about a millisecond.
func coverage() -> [UInt32: Double] {
    guard let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else { return [:] }
    var rects: [CGRect] = []
    for w in list {
        guard (w[kCGWindowLayer as String] as? Int) == 0, (w[kCGWindowAlpha as String] as? Double ?? 1) > 0.9,
              let b = w[kCGWindowBounds as String] as? NSDictionary, let r = CGRect(dictionaryRepresentation: b),
              r.width > 80, r.height > 80 else { continue }
        rects.append(r)
    }
    let top = NSScreen.screens.first?.frame.maxY ?? 0   // Cocoa counts up from the bottom of the main screen, window positions down from its top
    var out: [UInt32: Double] = [:]
    for s in NSScreen.screens {
        let v = s.visibleFrame
        let area = CGRect(x: v.minX, y: top - v.maxY, width: v.width, height: v.height)
        let mine = rects.filter { $0.intersects(area) }
        var hit = 0
        let cols = 40, rows = 25
        if !mine.isEmpty {
            for i in 0..<cols { for j in 0..<rows {
                let p = CGPoint(x: area.minX + (CGFloat(i) + 0.5) * area.width / CGFloat(cols), y: area.minY + (CGFloat(j) + 0.5) * area.height / CGFloat(rows))
                if mine.contains(where: { $0.contains(p) }) { hit += 1 }
            } }
        }
        out[displayID(s)] = Double(hit) / Double(cols * rows)
    }
    return out
}

let args = CommandLine.arguments
guard args.count >= 2 else { warn("usage: desktop-picture get-all | set <path> [id] | tidy <text>... | folder add|remove <path> | serve"); exit(2) }

switch args[1] {
case "get":
    if let s = NSScreen.main, let u = NSWorkspace.shared.desktopImageURL(for: s) { print(u.path) }
case "get-all":
    for s in NSScreen.screens { if let u = NSWorkspace.shared.desktopImageURL(for: s) { print("\(displayID(s))\t\(u.path)") } }
case "set":
    guard args.count >= 3 else { exit(2) }
    let id = args.count >= 4 ? UInt32(args[3]) ?? 0 : 0
    exit(setPicture(args[2], on: id) ? 0 : 1)
case "tidy":
    print(tidy(Array(args.dropFirst(2))))
case "uses":
    let texts = Array(args.dropFirst(2))
    print(picturesInUse().filter { p in texts.contains(where: { p.contains($0) }) }.count)
case "saver-chosen":
    print(saverChosen())
case "saver-reset":
    guard args.count >= 3 else { exit(2) }
    print(saverReset(backup: args[2]) ? "ok" : "failed")
case "folder":
    guard args.count >= 4, ["add", "remove"].contains(args[2]) else { exit(2) }
    exit(folder(add: args[2] == "add", args[3]) ? 0 : 1)
case "serve":
    var restores: [UInt32: String] = [:], ours: [String] = [], watched: String? = nil
    var lastPick: [UInt32: String] = [:], covered: [UInt32: Bool] = [:]
    var desktops: [UInt32: String] = [:]   // the picture each screen's desktop should show (0 = every screen)

    // Keeps the Mac's own desktop picture on Livepane's picture of what each screen plays. macOS keeps a picture per Space once an
    // app sets one, so this runs again on each Space as you switch to it. Each set adds the picture to "Your Photos", so the
    // entry is taken out again straight after.
    func applyDesktops() {
        guard !desktops.isEmpty else { return }
        var dirs = Set<String>(), changed = false
        for s in NSScreen.screens {
            let id = displayID(s)
            guard let p = desktops[id] ?? desktops[0], FileManager.default.fileExists(atPath: p) else { continue }
            let want = URL(fileURLWithPath: p).standardizedFileURL
            if NSWorkspace.shared.desktopImageURL(for: s)?.standardizedFileURL.path == want.path { continue }
            if setPicture(p, on: id) { changed = true; dirs.insert(want.deletingLastPathComponent().path + "/") }
        }
        guard changed else { return }
        say("desktop set")
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { let n = tidy(Array(dirs)); if n > 0 { say("desktop tidied \(n)") } }
    }

    func restore() {
        guard !restores.isEmpty, !ours.isEmpty else { return }
        for s in NSScreen.screens {
            let id = displayID(s)
            guard let u = NSWorkspace.shared.desktopImageURL(for: s), ours.contains(where: { u.path.contains($0) }),
                  let p = restores[id] ?? restores[0], FileManager.default.fileExists(atPath: p) else { continue }
            if setPicture(p, on: id) { say("restored \(id)") }
        }
    }
    func checkPicks() {
        guard let dir = watched else { return }
        for s in NSScreen.screens {
            let id = displayID(s)
            guard let u = NSWorkspace.shared.desktopImageURL(for: s) else { continue }
            let p = u.path
            if lastPick[id] == p { continue }
            let first = lastPick[id] == nil
            lastPick[id] = p
            if !first && p.hasPrefix(dir) { say("picked \(id) \(p)") }   // only changes: the picture already up at start is not a pick
        }
    }
    func checkCover() {
        for (id, c) in coverage() {
            let now = c >= 0.97
            if covered[id] != now { covered[id] = now; say("covered \(id) \(now ? 1 : 0)") }
        }
    }

    NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.activeSpaceDidChangeNotification, object: nil, queue: .main) { _ in
        restore(); applyDesktops(); checkCover()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { restore(); applyDesktops(); checkPicks() }   // the Space's own picture can land after the notification
    }
    NotificationCenter.default.addObserver(forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main) { _ in
        restore(); applyDesktops(); covered.removeAll(); checkCover()
    }
    // windows move with apps: look again right away (and once their animation has settled) when one comes forward or goes
    let soon = { checkCover(); DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { checkCover() } }
    for n in [NSWorkspace.didActivateApplicationNotification, NSWorkspace.didHideApplicationNotification,
              NSWorkspace.didUnhideApplicationNotification, NSWorkspace.didTerminateApplicationNotification] {
        NSWorkspace.shared.notificationCenter.addObserver(forName: n, object: nil, queue: .main) { _ in soon() }
    }
    var tick = 0
    Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { _ in
        checkCover()
        tick += 1
        if tick % 3 == 0 { checkPicks() }
    }

    let stdin = FileHandle.standardInput
    var buffer = Data()
    stdin.readabilityHandler = { h in
        let chunk = h.availableData
        if chunk.isEmpty { DispatchQueue.main.async { exit(0) }; return }
        buffer.append(chunk)
        while let nl = buffer.firstIndex(of: 10) {
            let line = String(decoding: buffer[buffer.startIndex..<nl], as: UTF8.self)
            buffer.removeSubrange(buffer.startIndex...nl)
            let parts = line.split(separator: " ", maxSplits: 2).map(String.init)
            DispatchQueue.main.async {
                switch parts.first {
                case "restore" where parts.count == 3:
                    if let id = UInt32(parts[1]) { restores[id] = parts[2]; restore() }
                case "desktop" where parts.count == 3:   // desktop <id> <path>: keep that picture on a screen (0 = every screen)
                    if let id = UInt32(parts[1]) {
                        if id == 0 { desktops.removeAll() }
                        desktops[id] = parts[2]; applyDesktops()
                    }
                case "desktop-off":
                    desktops.removeAll()
                case "ours" where parts.count >= 2:
                    ours.append(parts.dropFirst().joined(separator: " ")); restore()
                case "watch" where parts.count >= 2:
                    var dir = parts.dropFirst().joined(separator: " ")
                    if !dir.hasSuffix("/") { dir += "/" }
                    watched = dir; checkPicks()
                default: break
                }
            }
        }
    }
    _ = NSApplication.shared
    NSApp.setActivationPolicy(.prohibited)
    checkCover()
    NSApp.run()
default:
    exit(2)
}
