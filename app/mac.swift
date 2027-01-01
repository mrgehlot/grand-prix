// Grand Prix as a Mac app: starts the game's own server, shows the game in a window, and stops everything when the window closes.
import Cocoa
import WebKit

/// The page uses the keys itself; without this macOS beeps for every one of them.
final class Window: NSWindow { override func noResponder(for s: Selector) {} }

final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate {
  var window: Window!, web: WKWebView!, game: Process?, port = 0, closing = false, awake: NSObjectProtocol?
  let env = ProcessInfo.processInfo.environment, folder = Bundle.main.resourceURL!.appendingPathComponent("game")

  func applicationDidFinishLaunching(_ n: Notification) {
    menus()
    let dark = NSColor(red: 0.047, green: 0.055, blue: 0.063, alpha: 1), screen = NSScreen.main?.visibleFrame.size ?? NSSize(width: 1440, height: 900)
    window = Window(contentRect: NSRect(x: 0, y: 0, width: min(1440, screen.width * 0.92), height: min(860, screen.height * 0.9)), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
    window.title = "Grand Prix"; window.appearance = NSAppearance(named: .darkAqua); window.backgroundColor = dark; window.titlebarAppearsTransparent = true
    window.minSize = NSSize(width: 760, height: 460); window.collectionBehavior = [.fullScreenPrimary]; window.isReleasedWhenClosed = false; window.delegate = self
    let c = WKWebViewConfiguration(); c.mediaTypesRequiringUserActionForPlayback = []; c.preferences.isElementFullscreenEnabled = true; smooth(c.preferences)
    web = WKWebView(frame: window.contentView!.bounds, configuration: c); web.autoresizingMask = [.width, .height]; web.navigationDelegate = self; web.uiDelegate = self; web.underPageBackgroundColor = dark; web.alphaValue = 0
    // a race goes on while another window covers this one; friends may be in it
    let covered = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:"); if web.responds(to: covered) { typealias Set = @convention(c) (AnyObject, Selector, Bool) -> Void; unsafeBitCast(web.method(for: covered), to: Set.self)(web, covered, false) }
    window.contentView!.addSubview(web); window.center(); window.setFrameAutosaveName("game"); window.makeKeyAndOrderFront(nil); window.makeFirstResponder(web); NSApp.activate(ignoringOtherApps: true)
    awake = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .idleDisplaySleepDisabled, .latencyCritical], reason: "A race is on")
    start(Int(env["PORT"] ?? "") ?? 5200)
  }

  /// WebKit holds pages at 60 frames a second unless told otherwise. Skipped where this switch does not exist.
  func smooth(_ p: WKPreferences) {
    let list = NSSelectorFromString("_features"), set = NSSelectorFromString("_setEnabled:forFeature:")
    guard let t = WKPreferences.self as AnyObject?, t.responds(to: list), p.responds(to: set), let all = t.perform(list)?.takeUnretainedValue() as? [NSObject] else { return }
    guard let f = all.first(where: { $0.responds(to: NSSelectorFromString("key")) && $0.value(forKey: "key") as? String == "PreferPageRenderingUpdatesNear60FPSEnabled" }) else { return }
    typealias Set = @convention(c) (AnyObject, Selector, Bool, AnyObject) -> Void
    unsafeBitCast(p.method(for: set), to: Set.self)(p, set, false, f)
  }

  /// Another program may already use the port, so the next ones are tried too. Friends find the race either way.
  func start(_ at: Int, tries: Int = 10) {
    guard tries > 0 else { return fail("No free port was found. Restart the computer and try again.") }
    #if arch(arm64)
    let arch = "arm64"
    #else
    let arch = "x86_64"
    #endif
    let p = Process(), ready = Pipe(); var up = false
    p.executableURL = folder.appendingPathComponent("runtime/node-" + arch); p.arguments = ["server/server.mjs"]; p.currentDirectoryURL = folder
    p.environment = env.merging(["PORT": String(at), "GP_APP": "1"]) { $1 }; p.standardInput = Pipe(); p.standardOutput = ready
    ready.fileHandleForReading.readabilityHandler = { h in
      let d = h.availableData; if d.isEmpty { h.readabilityHandler = nil; return }
      if String(decoding: d, as: UTF8.self).contains("is running") { DispatchQueue.main.async { up = true; self.port = at; self.web.load(URLRequest(url: URL(string: "http://localhost:\(at)/")!)) } }
    }
    p.terminationHandler = { _ in DispatchQueue.main.async { if self.closing { return }; if up { self.fail("The game stopped. Open it again to keep racing.") } else { self.start(at + 1, tries: tries - 1) } } }
    do { try p.run(); game = p } catch { fail("Part of the app is missing. Download it again from github.com/mrgehlot/grand-prix.") }
  }

  func fail(_ s: String) { let a = NSAlert(); a.messageText = "Grand Prix"; a.informativeText = s; a.runModal(); closing = true; NSApp.terminate(nil) }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { NSAnimationContext.runAnimationGroup { $0.duration = 0.35; w.animator().alphaValue = 1 } }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

  /// The game and friends' copies of it stay in the window; anything else opens in the browser.
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
    if let u = a.request.url, let h = u.host, h != "localhost", u.scheme == "https" { NSWorkspace.shared.open(u); return done(.cancel) }
    done(.allow)
  }

  /// Closing while friends are in your race ends it for them, so ask first.
  func windowShouldClose(_ s: NSWindow) -> Bool { NSApp.terminate(nil); return false }
  func applicationShouldTerminate(_ a: NSApplication) -> NSApplication.TerminateReply {
    if closing || port == 0 { return .terminateNow }
    var told = false; let answer = { (n: Int) in
      if told { return }; told = true; if n < 1 { return a.reply(toApplicationShouldTerminate: true) }
      let q = NSAlert(); q.messageText = n == 1 ? "A friend is in your race" : "\(n) friends are in your race"; q.informativeText = "Closing Grand Prix ends the race for everyone."; q.addButton(withTitle: "Keep playing"); q.addButton(withTitle: "Close"); a.reply(toApplicationShouldTerminate: q.runModal() == .alertSecondButtonReturn)
    }
    web.evaluateJavaScript("window.gpFriends?.() ?? 0") { v, _ in answer((v as? Int) ?? 0) }
    DispatchQueue.main.asyncAfter(deadline: .now() + 1) { answer(0) }
    return .terminateLater
  }
  func applicationWillTerminate(_ n: Notification) { closing = true; game?.terminate() }
  func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { true }
  func applicationShouldHandleReopen(_ a: NSApplication, hasVisibleWindows v: Bool) -> Bool { window.makeKeyAndOrderFront(nil); return true }
  @objc func browser() { if port > 0 { NSWorkspace.shared.open(URL(string: "http://localhost:\(port)/")!) } }

  func menus() {
    let bar = NSMenu(); func add(_ title: String, _ items: [(String, Selector?, String)]) { let i = NSMenuItem(), m = NSMenu(title: title); for (t, s, k) in items { m.addItem(t == "-" ? .separator() : NSMenuItem(title: t, action: s, keyEquivalent: k)) }; i.submenu = m; bar.addItem(i) }
    add("Grand Prix", [("About Grand Prix", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), ("-", nil, ""), ("Open in Browser", #selector(browser), ""), ("-", nil, ""), ("Hide Grand Prix", #selector(NSApplication.hide(_:)), "h"), ("Quit Grand Prix", #selector(NSApplication.terminate(_:)), "q")])
    add("Edit", [("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"), ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a")])
    add("View", [("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f")]); add("Window", [("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Close", #selector(NSWindow.performClose(_:)), "w")])
    bar.items[2].submenu?.items[0].keyEquivalentModifierMask = [.command, .control]; NSApp.mainMenu = bar
  }
}
let app = NSApplication.shared, run = App(); app.setActivationPolicy(.regular); app.delegate = run; app.run()
