import AppKit
let out = CommandLine.arguments[1], pong = CommandLine.arguments[2] == "pong", hush = CommandLine.arguments[2] == "hush"
let n = 1024, cs = CGColorSpaceCreateDeviceRGB()
let c = CGContext(data: nil, width: n, height: n, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
func col(_ h: Int, _ a: CGFloat = 1) -> CGColor { CGColor(red: CGFloat(h >> 16) / 255, green: CGFloat(h >> 8 & 255) / 255, blue: CGFloat(h & 255) / 255, alpha: a) }
c.setFillColor(col(0x0a090b)); c.fill(CGRect(x: 0, y: 0, width: n, height: n))
let g = CGGradient(colorsSpace: cs, colors: (hush ? [col(0x1d4a5c), col(0x0f2230), col(0x0a090b)] : [col(0x8c2a22), col(0x2a0f18), col(0x0a090b)]) as CFArray, locations: [0, 0.45, 1])!
c.drawLinearGradient(g, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: 900), options: [])
if pong {
  c.setLineCap(.round); c.setLineWidth(30)
  for i in 0..<3 {
    c.setStrokeColor(col(0xe8663a, 1 - CGFloat(i) * 0.3))
    for a in [CGFloat(0), .pi] { c.addArc(center: CGPoint(x: 512, y: 512), radius: CGFloat(170 + i * 85), startAngle: a - 0.62, endAngle: a + 0.62, clockwise: false); c.strokePath() }
  }
  c.setFillColor(col(0xfff1d8)); c.fillEllipse(in: CGRect(x: 422, y: 422, width: 180, height: 180))
} else if hush {
  // A sound behind a wall: rings reach it and go no further, and somebody small stands in the quiet.
  c.saveGState(); c.clip(to: CGRect(x: 0, y: 0, width: 600, height: n)); c.setLineWidth(26)
  for i in 0..<3 { c.setStrokeColor(col(0x8fd0dc, [0.95, 0.55, 0.28][i])); let r = CGFloat(150 + i * 105); c.strokeEllipse(in: CGRect(x: 330 - r, y: 512 - r, width: 2 * r, height: 2 * r)) }
  c.restoreGState()
  c.setFillColor(col(0x8fd0dc)); c.fillEllipse(in: CGRect(x: 262, y: 444, width: 136, height: 136))
  c.setFillColor(col(0x050709)); c.fill(CGRect(x: 600, y: 0, width: 90, height: n))
  c.setFillColor(col(0xfff1d8)); c.fillEllipse(in: CGRect(x: 806, y: 462, width: 100, height: 100))
} else {
  func poly(_ p: [(Int, Int)]) { c.move(to: CGPoint(x: p[0].0, y: p[0].1)); p.dropFirst().forEach { c.addLine(to: CGPoint(x: $0.0, y: $0.1)) }; c.fillPath() }
  c.setFillColor(col(0xffe9c9, 0.35)); poly([(512, 660), (0, 880), (0, 500)]); poly([(512, 660), (1024, 830), (1024, 550)])
  c.setFillColor(col(0x1a0a0d)); c.fill(CGRect(x: 402, y: 0, width: 220, height: 560)); c.fill(CGRect(x: 372, y: 540, width: 280, height: 40)); c.fill(CGRect(x: 432, y: 580, width: 160, height: 170)); poly([(402, 750), (512, 900), (622, 750)])
  c.setFillColor(col(0xfff1d8)); c.fill(CGRect(x: 462, y: 600, width: 100, height: 130))
  c.setFillColor(col(0xe8663a)); c.fillEllipse(in: CGRect(x: 447, y: 330, width: 130, height: 130))
}
try! NSBitmapImageRep(cgImage: c.makeImage()!).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
