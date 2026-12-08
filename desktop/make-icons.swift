// Draws the app's icons with CoreGraphics: the menu-bar template (a window pane crossed by waves) and the app icon.
// Run: swift scripts/make-icons.swift assets
import AppKit

func png(_ size: Int, _ path: String, _ draw: (CGContext, CGFloat) -> Void) {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4,
                               hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let cg = NSGraphicsContext.current!.cgContext
    cg.translateBy(x: 0, y: CGFloat(size)); cg.scaleBy(x: 1, y: -1)   // y down, like the SVG
    draw(cg, CGFloat(size))
    NSGraphicsContext.restoreGraphicsState()
    try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: path))
}

// the mark: a rounded window pane with a wave running across it
func wave(_ s: CGFloat, _ y: CGFloat, _ amp: CGFloat, _ x0: CGFloat, _ x1: CGFloat) -> CGMutablePath {
    let p = CGMutablePath(), n = 48
    for i in 0...n {
        let t = CGFloat(i) / CGFloat(n), x = x0 + (x1 - x0) * t
        let pt = CGPoint(x: x, y: y + sin(t * .pi * 2) * amp)
        if i == 0 { p.move(to: pt) } else { p.addLine(to: pt) }
    }
    return p
}

func tray(_ cg: CGContext, _ s: CGFloat) {
    let k = s / 18
    let pane = CGPath(roundedRect: CGRect(x: 2 * k, y: 2.5 * k, width: 14 * k, height: 13 * k), cornerWidth: 3 * k, cornerHeight: 3 * k, transform: nil)
    cg.setFillColor(NSColor.black.cgColor)
    cg.addPath(pane); cg.fillPath()
    cg.setBlendMode(.clear)
    cg.setLineWidth(1.6 * k); cg.setLineCap(.round)
    cg.addPath(wave(s, 7.4 * k, 1.5 * k, 4 * k, 14 * k)); cg.strokePath()
    cg.addPath(wave(s, 11.4 * k, 1.5 * k, 4 * k, 14 * k)); cg.strokePath()
}

func appIcon(_ cg: CGContext, _ s: CGFloat) {
    let inset = s * 0.1, r = CGRect(x: inset, y: inset, width: s - 2 * inset, height: s - 2 * inset)
    let shape = CGPath(roundedRect: r, cornerWidth: r.width * 0.225, cornerHeight: r.width * 0.225, transform: nil)
    let space = CGColorSpaceCreateDeviceRGB()
    cg.saveGState()
    cg.setShadow(offset: CGSize(width: 0, height: s * 0.012), blur: s * 0.03, color: NSColor(white: 0, alpha: 0.35).cgColor)
    cg.addPath(shape); cg.setFillColor(NSColor(red: 0.10, green: 0.12, blue: 0.25, alpha: 1).cgColor); cg.fillPath()
    cg.restoreGState()
    cg.saveGState(); cg.addPath(shape); cg.clip()
    // dusk: deep blue at the top, through violet, to a warm glow at the bottom
    let sky = CGGradient(colorsSpace: space, colors: [NSColor(red: 0.09, green: 0.13, blue: 0.33, alpha: 1).cgColor,
                                                      NSColor(red: 0.42, green: 0.20, blue: 0.52, alpha: 1).cgColor,
                                                      NSColor(red: 0.98, green: 0.55, blue: 0.42, alpha: 1).cgColor] as CFArray, locations: [0, 0.55, 1])!
    cg.drawLinearGradient(sky, start: CGPoint(x: r.midX, y: r.minY), end: CGPoint(x: r.midX, y: r.maxY), options: [])
    // a soft glow, like light coming through the pane
    let glow = CGGradient(colorsSpace: space, colors: [NSColor(red: 1, green: 0.85, blue: 0.65, alpha: 0.55).cgColor,
                                                       NSColor(red: 1, green: 0.85, blue: 0.65, alpha: 0).cgColor] as CFArray, locations: [0, 1])!
    cg.drawRadialGradient(glow, startCenter: CGPoint(x: s * 0.62, y: s * 0.40), startRadius: 0, endCenter: CGPoint(x: s * 0.62, y: s * 0.40), endRadius: s * 0.36, options: [])
    // waves of light across the pane
    cg.setLineCap(.round)
    let waves: [(CGFloat, CGFloat, CGFloat)] = [(0.44, 0.05, 0.85), (0.58, 0.05, 0.6), (0.72, 0.05, 0.38)]
    for (y, amp, a) in waves {
        cg.setStrokeColor(NSColor(white: 1, alpha: a).cgColor); cg.setLineWidth(s * 0.035)
        cg.addPath(wave(s, s * y, s * amp, r.minX - s * 0.02, r.maxX + s * 0.02)); cg.strokePath()
    }
    // the pane: a glassy inner frame with a mullion
    let paneR = r.insetBy(dx: s * 0.09, dy: s * 0.09)
    cg.setStrokeColor(NSColor(white: 1, alpha: 0.9).cgColor); cg.setLineWidth(s * 0.03)
    cg.addPath(CGPath(roundedRect: paneR, cornerWidth: paneR.width * 0.14, cornerHeight: paneR.width * 0.14, transform: nil)); cg.strokePath()
    cg.setStrokeColor(NSColor(white: 1, alpha: 0.55).cgColor); cg.setLineWidth(s * 0.018)
    cg.move(to: CGPoint(x: paneR.midX, y: paneR.minY)); cg.addLine(to: CGPoint(x: paneR.midX, y: paneR.maxY)); cg.strokePath()
    cg.restoreGState()
}

let out = CommandLine.arguments[1]
png(18, out + "/trayTemplate.png", tray)
png(36, out + "/trayTemplate@2x.png", tray)
png(1024, out + "/icon-1024.png", appIcon)
