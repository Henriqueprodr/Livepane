// Draws the menu-bar template icon (a window pane crossed by waves) with CoreGraphics.
// The app icon is not drawn here: it comes from design/icon (make.py → Livepane-1024.png → assets/icon.icns).
// Run: swift desktop/make-icons.swift desktop/assets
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

let out = CommandLine.arguments[1]
png(18, out + "/trayTemplate.png", tray)
png(36, out + "/trayTemplate@2x.png", tray)
