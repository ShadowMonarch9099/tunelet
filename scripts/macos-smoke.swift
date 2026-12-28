// Helper for macos-smoke.sh: look at Tunelet's window and click it.
//   bounds           prints "x y width height" of the visible widget
//   click X Y        left-clicks a point
//   key CODE         presses a key
//   front            prints the bundle id of the active app
import AppKit

func bounds() -> CGRect? {
    let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]] ?? []
    for w in list where (w[kCGWindowOwnerName as String] as? String)?.lowercased() == "tunelet" {
        guard let d = w[kCGWindowBounds as String] as? NSDictionary, let r = CGRect(dictionaryRepresentation: d) else { continue }
        if r.height > 40 { return r } // not the menu bar icon
    }
    return nil
}

func mouse(_ t: CGEventType, _ p: CGPoint) {
    CGEvent(mouseEventSource: nil, mouseType: t, mouseCursorPosition: p, mouseButton: .left)?.post(tap: .cghidEventTap)
    usleep(80_000)
}

let a = CommandLine.arguments
switch a.count > 1 ? a[1] : "" {
case "bounds":
    guard let r = bounds() else { print("none"); exit(1) }
    print(Int(r.minX), Int(r.minY), Int(r.width), Int(r.height))
case "click":
    let p = CGPoint(x: Double(a[2])!, y: Double(a[3])!)
    mouse(.mouseMoved, p); mouse(.leftMouseDown, p); mouse(.leftMouseUp, p)
case "key":
    for down in [true, false] {
        CGEvent(keyboardEventSource: nil, virtualKey: CGKeyCode(a[2])!, keyDown: down)?.post(tap: .cghidEventTap)
        usleep(50_000)
    }
case "front":
    print(NSWorkspace.shared.frontmostApplication?.bundleIdentifier ?? "none")
default:
    print("usage: bounds | click X Y | key CODE | front"); exit(2)
}
