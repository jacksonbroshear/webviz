import AppKit
import WebKit

// webviz for the Mac: shows the webviz page in its own window and feeds it whatever the Mac is playing,
// captured with a Core Audio process tap. The page does all the analysis and drawing; this app only
// supplies the window and the sound.

/// Serves the page's files from inside the app bundle under webviz://app/, so the page loads as
/// ordinary same-origin JavaScript modules.
final class BundleFiles: NSObject, WKURLSchemeHandler {
    let root: URL

    init(root: URL) {
        self.root = root.standardizedFileURL
    }

    private static let types = [
        "html": "text/html; charset=utf-8",
        "js": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "jpg": "image/jpeg",
        "png": "image/png",
        "svg": "image/svg+xml",
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let path = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let file = root.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let type = Self.types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": type,
            "Content-Length": String(data.count),
            "Cache-Control": "no-store",
        ])!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var window: NSWindow!
    private var webView: WKWebView!
    private let ring = SampleRing(capacity: 48_000)
    private lazy var capture = SystemAudioCapture(ring: ring)
    private var cursor = 0
    private var pageReady = false
    private var timer: Timer?

    // For telling apart "nothing is playing" from "macOS is withholding the audio".
    private var captureRunning = false
    private var lastSound = Date()
    private var showingHint = false
    private var lastLog = Date.distantPast
    private var soundSinceLog = false

    private let permissionHint = "No sound is reaching webviz. If music is playing, allow webviz in System Settings → Privacy & Security → Screen & System Audio Recording → System Audio Recording Only, then reopen it."

    func applicationDidFinishLaunching(_ notification: Notification) {
        buildMenu()

        let config = WKWebViewConfiguration()
        let web = Bundle.main.resourceURL!.appendingPathComponent("web")
        config.setURLSchemeHandler(BundleFiles(root: web), forURLScheme: "webviz")
        config.userContentController.add(self, name: "webviz")
        config.mediaTypesRequiringUserActionForPlayback = []

        let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        let size = NSSize(width: screen.width * 0.8, height: screen.height * 0.8)
        window = NSWindow(
            contentRect: NSRect(x: screen.midX - size.width / 2, y: screen.midY - size.height / 2, width: size.width, height: size.height),
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        window.title = "webviz"
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.backgroundColor = .black
        window.collectionBehavior = [.fullScreenPrimary]
        window.setFrameAutosaveName("webviz")

        webView = WKWebView(frame: window.contentView!.bounds, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")
        window.contentView!.addSubview(webView)
        webView.load(URLRequest(url: URL(string: "webviz://app/index.html")!))

        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(webView)
        NSApp.activate(ignoringOtherApps: true)
        if !CommandLine.arguments.contains("--windowed") {
            window.toggleFullScreen(nil)
        }

        startCapture()
        timer = Timer(timeInterval: 1.0 / 60, repeats: true) { [weak self] _ in self?.tick() }
        RunLoop.main.add(timer!, forMode: .common)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    private func startCapture() {
        capture.onStop = { [weak self] error in
            DispatchQueue.main.async { self?.status("Audio capture stopped: \(error.localizedDescription)") }
        }
        // Starting the tap can wait on the permission prompt, so keep it off the main thread.
        let capture = self.capture
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                try capture.start()
                DispatchQueue.main.async {
                    self.captureRunning = true
                    self.lastSound = Date()
                    NSLog("webviz: capture started at %d Hz", SystemAudioCapture.sampleRate)
                }
            } catch {
                DispatchQueue.main.async {
                    NSLog("webviz: capture failed: %@", error.localizedDescription)
                    self.status("Could not start system audio capture: \(error.localizedDescription)")
                }
            }
        }
    }

    /// Sends the samples captured since the last tick to the page.
    private func tick() {
        let samples = ring.read(since: &cursor)
        guard !samples.isEmpty else { return }
        var sound = false
        for s in samples where s != 0 {
            sound = true
            break
        }
        if sound {
            lastSound = Date()
            soundSinceLog = true
            if showingHint {
                showingHint = false
                status("")
            }
        } else if captureRunning, !showingHint, Date().timeIntervalSince(lastSound) > 6 {
            showingHint = true
            status(permissionHint)
        }
        if Date().timeIntervalSince(lastLog) > 5 {
            NSLog("webviz: frames received %d, sound in last 5s: %@", capture.framesReceived, soundSinceLog ? "yes" : "no")
            lastLog = Date()
            soundSinceLog = false
        }
        guard pageReady else { return }
        let data = samples.withUnsafeBufferPointer { Data(buffer: $0) }
        webView.evaluateJavaScript("webviz.feed('\(data.base64EncodedString())', \(SystemAudioCapture.sampleRate))")
    }

    private func status(_ message: String) {
        guard pageReady else { return }
        let escaped = message.replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "'", with: "\\'")
        webView.evaluateJavaScript("webviz.status('\(escaped)')")
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        pageReady = true
        NSLog("webviz: page loaded")
        if showingHint { status(permissionHint) }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        NSLog("webviz: page failed: %@", error.localizedDescription)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let action = body["action"] as? String else { return }
        if action == "fullscreen" { window.toggleFullScreen(nil) }
    }

    private func buildMenu() {
        let main = NSMenu()
        let appItem = NSMenuItem()
        main.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Hide webviz", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit webviz", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        let viewItem = NSMenuItem()
        main.addItem(viewItem)
        let viewMenu = NSMenu(title: "View")
        let full = viewMenu.addItem(withTitle: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        full.keyEquivalentModifierMask = [.command, .control]
        viewItem.submenu = viewMenu

        let windowItem = NSMenuItem()
        main.addItem(windowItem)
        let windowMenu = NSMenu(title: "Window")
        windowMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.miniaturize(_:)), keyEquivalent: "m")
        windowMenu.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        windowItem.submenu = windowMenu
        NSApp.mainMenu = main
        NSApp.windowsMenu = windowMenu
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
