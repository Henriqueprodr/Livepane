// Livepane's screen saver: the picture of the animation that is playing (Resources/still.jpg, which the app copies into this
// bundle whenever the animation changes), filling the screen. It reads the picture again each time it starts, as macOS keeps
// the process hosting it running for days.
//
// It used to be a web view playing the animation itself. On macOS 26 a screen saver's view is shown by another process
// (WallpaperAgent), and a web view inside it came out black even though its page ran; so did a picture set as layer content.
// So it paints the picture in draw(_:), like the screen savers that do show.
// Its log: ~/Library/Containers/com.apple.ScreenSaver.Engine.legacyScreenSaver/Data/Library/Logs/Livepane saver.log
import ScreenSaver

/// One line of the saver's log, in a file in the sandbox's own home (nothing from inside it reached the system log).
private func say(_ s: String) {
    let dir = NSHomeDirectory() + "/Library/Logs", file = dir + "/Livepane saver.log"
    try? FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
    if let a = try? FileManager.default.attributesOfItem(atPath: file), (a[.size] as? Int ?? 0) > 200_000 { try? FileManager.default.removeItem(atPath: file) }
    let line = "\(ISO8601DateFormatter().string(from: Date())) [\(getpid())] \(s)\n"
    if let h = FileHandle(forWritingAtPath: file) { h.seekToEndOfFile(); h.write(line.data(using: .utf8)!); try? h.close() }
    else { try? line.write(toFile: file, atomically: false, encoding: .utf8) }
}

@objc(LivepaneSaverView)
final class LivepaneSaverView: ScreenSaverView {
    private var picture: NSImage?
    private var drawn = 0

    private var loadedStamp = ""

    override init?(frame: NSRect, isPreview: Bool) {
        super.init(frame: frame, isPreview: isPreview)
        animationTimeInterval = 2   // nothing moves; a slow tick only repaints in case the screen was rebuilt
        loadPicture()
    }

    /// Reads still.jpg from disk again whenever it changed. macOS keeps the process hosting the saver running for days, and the
    /// app swaps the picture whenever the animation changes, so nothing loaded earlier may be reused.
    private func loadPicture() {
        let res = Bundle(for: LivepaneSaverView.self).bundleURL.appendingPathComponent("Contents/Resources")
        let url = res.appendingPathComponent("still.jpg")
        let attrs = try? FileManager.default.attributesOfItem(atPath: url.path)
        let size = attrs?[.size] as? Int ?? 0, date = attrs?[.modificationDate] as? Date ?? .distantPast
        let stamp = "\(size)|\(date.timeIntervalSince1970)"
        if stamp == loadedStamp, picture != nil { return }
        guard let data = try? Data(contentsOf: url, options: .uncached), let img = NSImage(data: data) else {
            picture = nil; loadedStamp = ""
            say("no still.jpg in the bundle (preview: \(isPreview))")
            return
        }
        picture = img; loadedStamp = stamp
        var scene = "?"
        if let d = try? Data(contentsOf: res.appendingPathComponent("settings.json"), options: .uncached),
           let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any], let s = o["scene"] as? String { scene = s }
        say("loaded still: \(scene), \(size) bytes, \(ISO8601DateFormatter().string(from: date)) (preview: \(isPreview), view \(Int(frame.width))x\(Int(frame.height)))")
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
    }

    // Painted the classic way, in draw(_:): on macOS 26 a screen saver's own layer content (layer.contents, or a web view's
    // layers) came out black, while savers that paint here show.
    override func draw(_ rect: NSRect) {
        NSColor(red: 0.05, green: 0.045, blue: 0.035, alpha: 1).setFill()
        bounds.fill()
        guard let img = picture, img.size.width > 0, img.size.height > 0 else { return }
        let k = max(bounds.width / img.size.width, bounds.height / img.size.height)   // fill, cropping the overflow
        let w = img.size.width * k, h = img.size.height * k
        img.draw(in: NSRect(x: bounds.midX - w / 2, y: bounds.midY - h / 2, width: w, height: h), from: .zero, operation: .copy, fraction: 1)
        drawn += 1
        if drawn == 1 { say("drew still into \(Int(bounds.width))x\(Int(bounds.height))") }
    }

    override func startAnimation() {
        super.startAnimation()
        say("start")
        loadPicture()
        needsDisplay = true
    }

    override func animateOneFrame() { needsDisplay = true }
    override var hasConfigureSheet: Bool { false }
}
