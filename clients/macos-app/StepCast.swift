import Cocoa
import WebKit
import CoreGraphics
import ApplicationServices
import Darwin

// MARK: - Lightweight Local Loopback HTTP Server (127.0.0.1 Secure Context)
final class LocalResourceServer {
    private let resourceDir: URL
    private var listenFD: Int32 = -1
    private var running = false
    private let queue = DispatchQueue(label: "app.meloza.stepcast.http", qos: .userInitiated, attributes: .concurrent)
    private(set) var port: UInt16 = 0

    init(resourceDir: URL) {
        self.resourceDir = resourceDir
    }

    func start() -> Bool {
        let fd = socket(AF_INET, SOCK_STREAM, 0)
        guard fd >= 0 else { return false }

        var opt: Int32 = 1
        setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &opt, socklen_t(MemoryLayout<Int32>.size))

        var addr = sockaddr_in()
        addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
        addr.sin_family = sa_family_t(AF_INET)
        addr.sin_port = 0 // OS picks an ephemeral port
        addr.sin_addr = in_addr(s_addr: inet_addr("127.0.0.1"))

        let bindRes = withUnsafePointer(to: &addr) {
            $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                bind(fd, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
            }
        }
        guard bindRes == 0 else {
            close(fd)
            return false
        }

        var boundAddr = sockaddr_in()
        var addrLen = socklen_t(MemoryLayout<sockaddr_in>.size)
        let nameRes = withUnsafeMutablePointer(to: &boundAddr) {
            $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                getsockname(fd, $0, &addrLen)
            }
        }
        guard nameRes == 0, listen(fd, 16) == 0 else {
            close(fd)
            return false
        }

        self.listenFD = fd
        self.port = UInt16(bigEndian: boundAddr.sin_port)
        self.running = true

        queue.async { [weak self] in
            self?.acceptLoop()
        }
        return true
    }

    func stop() {
        running = false
        if listenFD >= 0 {
            close(listenFD)
            listenFD = -1
        }
    }

    private func acceptLoop() {
        while running && listenFD >= 0 {
            var clientAddr = sockaddr_in()
            var clientLen = socklen_t(MemoryLayout<sockaddr_in>.size)
            let clientFD = withUnsafeMutablePointer(to: &clientAddr) {
                $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                    accept(listenFD, $0, &clientLen)
                }
            }
            if clientFD < 0 { continue }
            queue.async { [weak self] in
                self?.handleClient(clientFD)
            }
        }
    }

    private func handleClient(_ fd: Int32) {
        defer { close(fd) }
        var buffer = [UInt8](repeating: 0, count: 4096)
        let n = recv(fd, &buffer, buffer.count, 0)
        guard n > 0 else { return }

        let reqStr = String(decoding: buffer[0..<n], as: UTF8.self)
        guard let firstLine = reqStr.split(separator: "\r\n").first else { return }
        let parts = firstLine.split(separator: " ")
        guard parts.count >= 2 else { return }

        var rawPath = String(parts[1])
        if let qIdx = rawPath.firstIndex(of: "?") {
            rawPath = String(rawPath[..<qIdx])
        }
        if rawPath == "/" || rawPath.isEmpty {
            rawPath = "/studio.html"
        }

        // Strict filename sanitization to prevent directory traversal
        let cleanName = URL(fileURLWithPath: rawPath).lastPathComponent
        let targetURL = resourceDir.appendingPathComponent(cleanName)

        guard let fileData = try? Data(contentsOf: targetURL) else {
            let notFound = "HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nNot Found"
            _ = notFound.withCString { send(fd, $0, strlen($0), 0) }
            return
        }

        let mime: String
        switch targetURL.pathExtension.lowercased() {
        case "html": mime = "text/html; charset=utf-8"
        case "js": mime = "application/javascript; charset=utf-8"
        case "css": mime = "text/css; charset=utf-8"
        case "svg": mime = "image/svg+xml"
        case "png": mime = "image/png"
        case "jpg", "jpeg": mime = "image/jpeg"
        default: mime = "application/octet-stream"
        }

        let header = "HTTP/1.1 200 OK\r\nContent-Type: \(mime)\r\nContent-Length: \(fileData.count)\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
        var responseData = Data(header.utf8)
        responseData.append(fileData)
        responseData.withUnsafeBytes { rawBuf in
            guard let base = rawBuf.baseAddress else { return }
            var sent = 0
            while sent < responseData.count {
                let written = send(fd, base.advanced(by: sent), responseData.count - sent, 0)
                if written <= 0 { break }
                sent += written
            }
        }
    }
}

// MARK: - Local Vault Storage (Unlimited size in Application Support)
final class VaultStore {
    private let fileURL: URL
    private let queue = DispatchQueue(label: "app.meloza.stepcast.vault")

    init() {
        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        let dir = appSupport.appendingPathComponent("StepCast", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        self.fileURL = dir.appendingPathComponent("vault.json")
    }

    func load() -> [String: Any] {
        queue.sync {
            guard let data = try? Data(contentsOf: fileURL),
                  let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                return [
                    "stepcast_vault": [],
                    "stepcast_pro_license": NSNull()
                ]
            }
            return obj
        }
    }

    func save(patch: [String: Any]) -> Bool {
        queue.sync {
            var current: [String: Any] = [:]
            if let data = try? Data(contentsOf: fileURL),
               let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                current = obj
            }
            for (k, v) in patch {
                current[k] = v
            }
            guard let out = try? JSONSerialization.data(withJSONObject: current, options: []) else {
                return false
            }
            do {
                try out.write(to: fileURL, options: .atomic)
                return true
            } catch {
                return false
            }
        }
    }
}

// MARK: - Floating Braun-Style Recording HUD
final class RecordingHUDPanel: NSPanel {
    private let countLabel = NSTextField(labelWithString: "REC · 0 steps")
    private let snapBtn = NSButton(title: "+ Snap Step", target: nil, action: nil)
    private let stopBtn = NSButton(title: "■ Stop & Edit", target: nil, action: nil)

    var onSnap: (() -> Void)?
    var onStop: (() -> Void)?

    init() {
        let panelRect = NSRect(x: 0, y: 0, width: 390, height: 48)
        super.init(
            contentRect: panelRect,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        self.level = .floating
        self.isFloatingPanel = true
        self.hidesOnDeactivate = false
        self.isOpaque = false
        self.backgroundColor = .clear
        self.hasShadow = true
        self.isMovableByWindowBackground = true
        self.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]

        let container = NSView(frame: panelRect)
        container.wantsLayer = true
        container.layer?.backgroundColor = NSColor(calibratedRed: 0.08, green: 0.08, blue: 0.075, alpha: 0.96).cgColor
        container.layer?.cornerRadius = 6
        container.layer?.borderWidth = 1.5
        container.layer?.borderColor = NSColor(calibratedRed: 0.875, green: 0.275, blue: 0.094, alpha: 1.0).cgColor

        let dot = NSView(frame: NSRect(x: 14, y: 19, width: 10, height: 10))
        dot.wantsLayer = true
        dot.layer?.cornerRadius = 5
        dot.layer?.backgroundColor = NSColor(calibratedRed: 0.875, green: 0.275, blue: 0.094, alpha: 1.0).cgColor
        container.addSubview(dot)

        countLabel.frame = NSRect(x: 32, y: 14, width: 130, height: 20)
        countLabel.textColor = NSColor(calibratedRed: 0.97, green: 0.965, blue: 0.95, alpha: 1.0)
        countLabel.font = NSFont.monospacedDigitSystemFont(ofSize: 13, weight: .bold)
        container.addSubview(countLabel)

        snapBtn.frame = NSRect(x: 168, y: 10, width: 98, height: 28)
        snapBtn.bezelStyle = .rounded
        snapBtn.target = self
        snapBtn.action = #selector(handleSnap)
        container.addSubview(snapBtn)

        stopBtn.frame = NSRect(x: 274, y: 10, width: 104, height: 28)
        stopBtn.bezelStyle = .rounded
        stopBtn.contentTintColor = NSColor(calibratedRed: 0.875, green: 0.275, blue: 0.094, alpha: 1.0)
        stopBtn.target = self
        stopBtn.action = #selector(handleStop)
        container.addSubview(stopBtn)

        self.contentView = container
    }

    func updateCount(_ count: Int) {
        countLabel.stringValue = "REC · \(count) step\(count == 1 ? "" : "s")"
    }

    func showAtTopCenter() {
        if let screen = NSScreen.main ?? NSScreen.screens.first {
            let vf = screen.visibleFrame
            let x = vf.midX - frame.width / 2
            let y = vf.maxY - frame.height - 16
            setFrameOrigin(NSPoint(x: x, y: y))
        }
        orderFrontRegardless()
    }

    @objc private func handleSnap() { onSnap?() }
    @objc private func handleStop() { onStop?() }
}

// MARK: - Main AppDelegate
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private var window: NSWindow!
    private var statusItem: NSStatusItem!
    private var webView: WKWebView!
    private var server: LocalResourceServer?
    private let vaultStore = VaultStore()
    private lazy var hudPanel = RecordingHUDPanel()

    private var isRecording = false
    private var recordingStepCount = 0
    private var globalClickMonitor: Any?
    private var isCapturingNow = false
    private var lastCaptureTime: Date = .distantPast
    private var recordMenuItem: NSMenuItem?
    private var statusRecordMenuItem: NSMenuItem?

    func applicationDidFinishLaunching(_ notification: Notification) {
        setupMainMenu()
        setupStatusBar()
        startLocalServer()
        setupStudioWindow()
        setupHUDCallbacks()
    }

    func applicationWillTerminate(_ notification: Notification) {
        stopRecordingSession(restoreWindow: false)
        server?.stop()
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showStudioWindow()
        return true
    }

    // MARK: - Server
    private func startLocalServer() {
        guard let resURL = Bundle.main.resourceURL else { return }
        let srv = LocalResourceServer(resourceDir: resURL)
        if srv.start() {
            self.server = srv
        }
    }

    // MARK: - Menus (Includes full Edit menu so Cmd+C / Cmd+V / Cmd+A work everywhere!)
    private func setupMainMenu() {
        let mainMenu = NSMenu()

        // App Menu
        let appItem = NSMenuItem()
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "About StepCast", action: #selector(showAboutAlert), keyEquivalent: "")
        appMenu.addItem(withTitle: "Check Screen & Auto-Click Permissions...", action: #selector(showPermissionsGuide), keyEquivalent: "")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Hide StepCast", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Quit StepCast", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu
        mainMenu.addItem(appItem)

        // File Menu
        let fileItem = NSMenuItem()
        let fileMenu = NSMenu(title: "File")
        fileMenu.addItem(withTitle: "New SOP Guide", action: #selector(triggerNewGuide), keyEquivalent: "n")
        let recItem = NSMenuItem(title: "Start Click Recording", action: #selector(toggleRecording), keyEquivalent: "R")
        recItem.keyEquivalentModifierMask = [.command, .shift]
        fileMenu.addItem(recItem)
        self.recordMenuItem = recItem

        let snapItem = NSMenuItem(title: "Capture Screen Step", action: #selector(triggerSingleCapture), keyEquivalent: "2")
        snapItem.keyEquivalentModifierMask = [.command, .shift]
        fileMenu.addItem(snapItem)

        fileMenu.addItem(NSMenuItem.separator())
        fileMenu.addItem(withTitle: "Export Single-File HTML...", action: #selector(triggerExportHtml), keyEquivalent: "e")
        let pngItem = NSMenuItem(title: "Export Poster PNG...", action: #selector(triggerExportPng), keyEquivalent: "P")
        pngItem.keyEquivalentModifierMask = [.command, .shift]
        fileMenu.addItem(pngItem)
        fileMenu.addItem(NSMenuItem.separator())
        fileMenu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        fileItem.submenu = fileMenu
        mainMenu.addItem(fileItem)

        // Edit Menu (essential for copy/paste/select all inside WKWebView inputs)
        let editItem = NSMenuItem()
        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(NSMenuItem.separator())
        editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = editMenu
        mainMenu.addItem(editItem)

        // Window Menu
        let winItem = NSMenuItem()
        let winMenu = NSMenu(title: "Window")
        winMenu.addItem(withTitle: "Open StepCast Studio", action: #selector(showStudioWindow), keyEquivalent: "0")
        winMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        winMenu.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        winItem.submenu = winMenu
        mainMenu.addItem(winItem)

        NSApp.mainMenu = mainMenu
    }

    private func setupStatusBar() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        statusItem.button?.title = "StepCast"

        let menu = NSMenu()
        let recItem = NSMenuItem(title: "● Start Click Recording", action: #selector(toggleRecording), keyEquivalent: "")
        menu.addItem(recItem)
        self.statusRecordMenuItem = recItem

        menu.addItem(withTitle: "Capture Screen Step (⇧⌘2)", action: #selector(triggerSingleCapture), keyEquivalent: "")
        menu.addItem(NSMenuItem.separator())
        menu.addItem(withTitle: "Open StepCast Studio", action: #selector(showStudioWindow), keyEquivalent: "")
        menu.addItem(withTitle: "Upgrade to StepCast Pro ($9/mo)", action: #selector(openUpgradePage), keyEquivalent: "")
        menu.addItem(NSMenuItem.separator())
        menu.addItem(withTitle: "Quit StepCast", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        statusItem.menu = menu
    }

    private func setupHUDCallbacks() {
        hudPanel.onSnap = { [weak self] in
            self?.captureDuringRecording(manualSnap: true)
        }
        hudPanel.onStop = { [weak self] in
            self?.stopRecordingSession(restoreWindow: true)
        }
    }

    // MARK: - Studio Window & Native JS Bridge
    private func setupStudioWindow() {
        let rect = NSRect(x: 0, y: 0, width: 1280, height: 820)
        window = NSWindow(
            contentRect: rect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.minSize = NSSize(width: 920, height: 600)
        window.center()
        window.title = "StepCast Desktop Studio"
        window.isReleasedWhenClosed = false
        window.delegate = self

        let config = WKWebViewConfiguration()
        let contentController = WKUserContentController()
        contentController.add(self, name: "stepcast")

        let bridgeScriptSource = """
        (function() {
          const pending = new Map();
          let seq = 1;
          window.__stepcastResolve = function(id, payload) {
            const entry = pending.get(id);
            if (!entry) return;
            pending.delete(id);
            entry.resolve(payload);
          };
          window.STEPCAST_NATIVE = {
            platform: "macos",
            version: "0.6.0",
            invoke: function(action, payload) {
              return new Promise(function(resolve) {
                const id = seq++;
                pending.set(id, { resolve: resolve });
                window.webkit.messageHandlers.stepcast.postMessage({
                  id: id,
                  action: action,
                  payload: payload || {}
                });
              });
            }
          };
        })();
        """
        let userScript = WKUserScript(source: bridgeScriptSource, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        contentController.addUserScript(userScript)
        config.userContentController = contentController

        webView = WKWebView(frame: rect, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        window.contentView = webView

        if let srv = server, srv.port > 0, let url = URL(string: "http://127.0.0.1:\(srv.port)/studio.html?native=macos") {
            webView.load(URLRequest(url: url))
        } else if let htmlURL = Bundle.main.url(forResource: "studio", withExtension: "html") {
            webView.loadFileURL(htmlURL, allowingReadAccessTo: htmlURL.deletingLastPathComponent())
        }

        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    // MARK: - WKNavigationDelegate / WKUIDelegate (External links open in Safari/default browser)
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = navigationAction.request.url {
            let host = url.host ?? ""
            if url.scheme == "http" && host == "127.0.0.1" {
                decisionHandler(.allow)
                return
            }
            if url.scheme == "file" {
                decisionHandler(.allow)
                return
            }
            if url.scheme == "https" || url.scheme == "http" {
                NSWorkspace.shared.open(url)
                decisionHandler(.cancel)
                return
            }
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url {
            NSWorkspace.shared.open(url)
        }
        return nil
    }

    // MARK: - WKScriptMessageHandler
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let reqId = body["id"] as? Int,
              let action = body["action"] as? String else { return }
        let payload = body["payload"] as? [String: Any] ?? [:]

        switch action {
        case "storage.load":
            let data = vaultStore.load()
            resolveJS(reqId, result: data)

        case "storage.save":
            let ok = vaultStore.save(patch: payload)
            resolveJS(reqId, result: ["ok": ok])

        case "clipboard.write":
            let text = payload["text"] as? String ?? ""
            let pb = NSPasteboard.general
            pb.clearContents()
            let ok = pb.setString(text, forType: .string)
            resolveJS(reqId, result: ["ok": ok])

        case "openExternal":
            if let str = payload["url"] as? String, let url = URL(string: str) {
                NSWorkspace.shared.open(url)
            }
            resolveJS(reqId, result: ["ok": true])

        case "openFile":
            if let path = payload["path"] as? String {
                NSWorkspace.shared.open(URL(fileURLWithPath: path))
            }
            resolveJS(reqId, result: ["ok": true])

        case "export.saveHtml":
            let filename = payload["filename"] as? String ?? "stepcast-guide.html"
            let html = payload["html"] as? String ?? ""
            presentExportSavePanel(filename: filename, data: Data(html.utf8), title: "Export Interactive StepCast HTML", reqId: reqId)

        case "export.saveBinary":
            let filename = payload["filename"] as? String ?? "stepcast-poster.png"
            let b64 = payload["base64"] as? String ?? ""
            let title = payload["title"] as? String ?? "Export StepCast File"
            if let data = Data(base64Encoded: b64) {
                presentExportSavePanel(filename: filename, data: data, title: title, reqId: reqId)
            } else {
                resolveJS(reqId, result: ["ok": false, "error": "Invalid binary payload"])
            }

        case "export.savePdf":
            let filename = payload["filename"] as? String ?? "stepcast-guide.pdf"
            let html = payload["html"] as? String ?? ""
            exportHtmlToPdf(filename: filename, html: html, reqId: reqId)

        case "permissions.status":
            let hasScreen = CGPreflightScreenCaptureAccess()
            let hasAX = AXIsProcessTrusted()
            resolveJS(reqId, result: ["screen": hasScreen, "accessibility": hasAX])

        case "permissions.requestScreen":
            let granted = CGPreflightScreenCaptureAccess()
            if !granted {
                _ = CGRequestScreenCaptureAccess()
                openPrivacySettings(pane: "screen")
            }
            resolveJS(reqId, result: ["screen": CGPreflightScreenCaptureAccess()])

        case "permissions.openSettings":
            let pane = payload["pane"] as? String ?? "screen"
            openPrivacySettings(pane: pane)
            resolveJS(reqId, result: ["ok": true])

        case "capture.singleStep":
            performSingleStepCapture { [weak self] res in
                self?.resolveJS(reqId, result: res)
            }

        case "capture.startRecording":
            let res = startRecordingSession()
            resolveJS(reqId, result: res)

        case "capture.stopRecording":
            stopRecordingSession(restoreWindow: true)
            resolveJS(reqId, result: ["ok": true])

        default:
            resolveJS(reqId, result: ["ok": false, "error": "Unknown action: \(action)"])
        }
    }

    private func resolveJS(_ reqId: Int, result: Any) {
        let jsonStr: String
        if let data = try? JSONSerialization.data(withJSONObject: result, options: []),
           let str = String(data: data, encoding: .utf8) {
            jsonStr = str
        } else {
            jsonStr = "{}"
        }
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__stepcastResolve && window.__stepcastResolve(\(reqId), \(jsonStr));", completionHandler: nil)
        }
    }

    // MARK: - Native Save Panel & PDF Generator
    private var pdfWebView: WKWebView?
    private var pdfPendingFilename: String?
    private var pdfPendingReqId: Int?

    private func presentExportSavePanel(filename: String, data: Data, title: String, reqId: Int) {
        let panel = NSSavePanel()
        panel.title = title
        panel.nameFieldStringValue = filename
        panel.canCreateDirectories = true
        panel.beginSheetModal(for: window) { [weak self] response in
            guard response == .OK, let dest = panel.url else {
                self?.resolveJS(reqId, result: ["ok": false, "cancelled": true])
                return
            }
            do {
                try data.write(to: dest, options: .atomic)
                self?.resolveJS(reqId, result: ["ok": true, "path": dest.path])
            } catch {
                self?.resolveJS(reqId, result: ["ok": false, "error": error.localizedDescription])
            }
        }
    }

    private func exportHtmlToPdf(filename: String, html: String, reqId: Int) {
        let config = WKWebViewConfiguration()
        let offscreen = WKWebView(frame: NSRect(x: 0, y: 0, width: 920, height: 1200), configuration: config)
        self.pdfWebView = offscreen
        self.pdfPendingFilename = filename
        self.pdfPendingReqId = reqId
        offscreen.loadHTMLString(html, baseURL: nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.55) { [weak self] in
            guard let self = self, let wv = self.pdfWebView else { return }
            let pdfConfig = WKPDFConfiguration()
            wv.createPDF(configuration: pdfConfig) { [weak self] result in
                guard let self = self else { return }
                self.pdfWebView = nil
                switch result {
                case .success(let pdfData):
                    self.presentExportSavePanel(
                        filename: self.pdfPendingFilename ?? "stepcast-guide.pdf",
                        data: pdfData,
                        title: "Export StepCast SOP as PDF",
                        reqId: self.pdfPendingReqId ?? reqId
                    )
                case .failure(let err):
                    self.resolveJS(reqId, result: ["ok": false, "error": err.localizedDescription])
                }
            }
        }
    }

    // MARK: - Screen Capture Engine (Multi-monitor + Retina accurate via Quartz display rect)
    private func captureActiveScreen(mouseLoc: NSPoint, appName: String?) -> (dataUrl: String, cx: Double, cy: Double, label: String)? {
        guard let primaryScreen = NSScreen.screens.first else { return nil }
        let targetScreen = NSScreen.screens.first(where: { $0.frame.contains(mouseLoc) }) ?? NSScreen.main ?? primaryScreen

        let sf = targetScreen.frame
        let primaryHeight = primaryScreen.frame.height
        let qx = Int(round(sf.origin.x))
        let qy = Int(round(primaryHeight - (sf.origin.y + sf.height)))
        let qw = max(1, Int(round(sf.width)))
        let qh = max(1, Int(round(sf.height)))

        // Normalized click ratio (top-left origin for CSS / HTML)
        let cx = max(0.03, min(0.97, Double((mouseLoc.x - sf.minX) / sf.width)))
        let cy = max(0.03, min(0.97, Double(1.0 - (mouseLoc.y - sf.minY) / sf.height)))

        let tmpURL = FileManager.default.temporaryDirectory.appendingPathComponent("stepcast_\(UUID().uuidString).jpg")
        defer { try? FileManager.default.removeItem(at: tmpURL) }

        let task = Process()
        task.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
        task.arguments = ["-x", "-t", "jpg", "-R", "\(qx),\(qy),\(qw),\(qh)", tmpURL.path]

        do {
            try task.run()
            task.waitUntilExit()
        } catch {
            return nil
        }
        guard task.terminationStatus == 0,
              FileManager.default.fileExists(atPath: tmpURL.path),
              let rawData = try? Data(contentsOf: tmpURL),
              !rawData.isEmpty else {
            return nil
        }

        // Downscale wide Retina captures to max 1600px wide for snappy local vault & lightweight HTML export
        let finalData = resizeJpegIfNeeded(rawData: rawData, maxWidth: 1600, quality: 0.82) ?? rawData
        let dataUrl = "data:image/jpeg;base64," + finalData.base64EncodedString()

        let pctX = Int(round(cx * 100))
        let pctY = Int(round(cy * 100))
        let label: String
        if let app = appName, !app.isEmpty, app != "StepCast" {
            label = "Click in \(app) (\(pctX)%, \(pctY)%)"
        } else {
            label = "Screen capture at (\(pctX)%, \(pctY)%)"
        }
        return (dataUrl, cx, cy, label)
    }

    private func resizeJpegIfNeeded(rawData: Data, maxWidth: CGFloat, quality: CGFloat) -> Data? {
        guard let image = NSImage(data: rawData),
              let cgImage = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
            return nil
        }
        let origW = CGFloat(cgImage.width)
        let origH = CGFloat(cgImage.height)
        guard origW > maxWidth else { return rawData }

        let scale = maxWidth / origW
        let newW = Int(round(origW * scale))
        let newH = Int(round(origH * scale))

        guard let rep = NSBitmapImageRep(
            bitmapDataPlanes: nil,
            pixelsWide: newW,
            pixelsHigh: newH,
            bitsPerSample: 8,
            samplesPerPixel: 4,
            hasAlpha: true,
            isPlanar: false,
            colorSpaceName: .deviceRGB,
            bytesPerRow: 0,
            bitsPerPixel: 0
        ) else { return rawData }

        rep.size = NSSize(width: newW, height: newH)
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
        NSGraphicsContext.current?.imageInterpolation = .high
        image.draw(in: NSRect(x: 0, y: 0, width: newW, height: newH), from: .zero, operation: .copy, fraction: 1.0)
        NSGraphicsContext.restoreGraphicsState()

        return rep.representation(using: .jpeg, properties: [.compressionFactor: quality])
    }

    private func performSingleStepCapture(completion: @escaping ([String: Any]) -> Void) {
        if !CGPreflightScreenCaptureAccess() {
            _ = CGRequestScreenCaptureAccess()
            completion([
                "ok": false,
                "needsScreenPermission": true,
                "error": "Screen Recording permission required in System Settings → Privacy & Security → Screen Recording."
            ])
            return
        }

        let wasVisible = window.isVisible
        window.orderOut(nil)

        DispatchQueue.main.asyncAfter(deadline: .now() + 0.28) { [weak self] in
            guard let self = self else { return }
            let mouseLoc = NSEvent.mouseLocation
            let frontApp = NSWorkspace.shared.frontmostApplication?.localizedName

            DispatchQueue.global(qos: .userInitiated).async {
                let result = self.captureActiveScreen(mouseLoc: mouseLoc, appName: frontApp)
                DispatchQueue.main.async {
                    if wasVisible {
                        self.showStudioWindow()
                    }
                    guard let cap = result else {
                        completion([
                            "ok": false,
                            "needsScreenPermission": !CGPreflightScreenCaptureAccess(),
                            "error": "Screen capture failed. Verify Screen Recording permission for StepCast."
                        ])
                        return
                    }
                    self.pushStepToWebView(cap)
                    completion(["ok": true])
                }
            }
        }
    }

    // MARK: - Live Global Click Auto-Recording Mode
    private func startRecordingSession() -> [String: Any] {
        if !CGPreflightScreenCaptureAccess() {
            _ = CGRequestScreenCaptureAccess()
            return [
                "ok": false,
                "needsScreenPermission": true,
                "error": "Enable Screen Recording for StepCast in System Settings, then relaunch."
            ]
        }

        if isRecording {
            return ["ok": true]
        }

        // Prompt accessibility once softly if needed for global click detection (HUD manual Snap works regardless)
        if !AXIsProcessTrusted() {
            let opts = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary
            _ = AXIsProcessTrustedWithOptions(opts)
        }

        isRecording = true
        recordingStepCount = 0
        recordMenuItem?.title = "Stop Click Recording"
        statusRecordMenuItem?.title = "■ Stop Recording"
        statusItem.button?.title = "● REC (0)"

        // Create a fresh guide for this recording session
        let formatter = DateFormatter()
        formatter.dateFormat = "HH:mm"
        let title = "Recorded SOP (\(formatter.string(from: Date())))"
        if let encoded = encodeJSONString(title) {
            webView?.evaluateJavaScript("window.stepcastCreateNewGuide && window.stepcastCreateNewGuide(\(encoded));", completionHandler: nil)
        }
        webView?.evaluateJavaScript("window.stepcastSetRecordingState && window.stepcastSetRecordingState(true, 0);", completionHandler: nil)

        window.orderOut(nil)
        hudPanel.updateCount(0)
        hudPanel.showAtTopCenter()

        globalClickMonitor = NSEvent.addGlobalMonitorForEvents(matching: .leftMouseDown) { [weak self] _ in
            guard let self = self, self.isRecording else { return }
            let mouseLoc = NSEvent.mouseLocation
            // Ignore clicks inside our own floating HUD panel
            if self.hudPanel.frame.contains(mouseLoc) { return }
            self.captureDuringRecording(manualSnap: false)
        }

        return ["ok": true, "accessibilityGranted": AXIsProcessTrusted()]
    }

    private func captureDuringRecording(manualSnap: Bool) {
        guard isRecording, !isCapturingNow else { return }
        let now = Date()
        if !manualSnap && now.timeIntervalSince(lastCaptureTime) < 0.45 {
            return
        }
        isCapturingNow = true
        lastCaptureTime = now

        let mouseLoc = NSEvent.mouseLocation
        let frontApp = NSWorkspace.shared.frontmostApplication?.localizedName
        let delay: TimeInterval = manualSnap ? 0.18 : 0.06
        if manualSnap {
            hudPanel.orderOut(nil)
        }

        DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
            guard let self = self else { return }
            DispatchQueue.global(qos: .userInitiated).async {
                let cap = self.captureActiveScreen(mouseLoc: mouseLoc, appName: frontApp)
                DispatchQueue.main.async {
                    self.isCapturingNow = false
                    if manualSnap && self.isRecording {
                        self.hudPanel.orderFrontRegardless()
                    }
                    guard let cap = cap else { return }
                    self.recordingStepCount += 1
                    self.hudPanel.updateCount(self.recordingStepCount)
                    self.statusItem.button?.title = "● REC (\(self.recordingStepCount))"
                    self.pushStepToWebView(cap)
                    self.webView?.evaluateJavaScript(
                        "window.stepcastSetRecordingState && window.stepcastSetRecordingState(true, \(self.recordingStepCount));",
                        completionHandler: nil
                    )
                }
            }
        }
    }

    private func stopRecordingSession(restoreWindow: Bool) {
        if let mon = globalClickMonitor {
            NSEvent.removeMonitor(mon)
            globalClickMonitor = nil
        }
        isRecording = false
        hudPanel.orderOut(nil)
        recordMenuItem?.title = "Start Click Recording"
        statusRecordMenuItem?.title = "● Start Click Recording"
        statusItem.button?.title = "StepCast"

        webView?.evaluateJavaScript(
            "window.stepcastSetRecordingState && window.stepcastSetRecordingState(false, \(recordingStepCount));",
            completionHandler: nil
        )
        if restoreWindow {
            showStudioWindow()
        }
    }

    private func pushStepToWebView(_ cap: (dataUrl: String, cx: Double, cy: Double, label: String)) {
        guard let urlJSON = encodeJSONString(cap.dataUrl),
              let lblJSON = encodeJSONString(cap.label) else { return }
        let js = String(format: "window.stepcastAddCapturedStep && window.stepcastAddCapturedStep(%@, %.4f, %.4f, %@);", urlJSON, cap.cx, cap.cy, lblJSON)
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func encodeJSONString(_ str: String) -> String? {
        guard let data = try? JSONSerialization.data(withJSONObject: [str], options: []),
              let arr = String(data: data, encoding: .utf8),
              arr.count >= 2 else { return nil }
        return String(arr.dropFirst().dropLast())
    }

    private func openPrivacySettings(pane: String) {
        let urlStr = pane == "accessibility"
            ? "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"
            : "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture"
        if let url = URL(string: urlStr) {
            NSWorkspace.shared.open(url)
        }
    }

    // MARK: - Menu Actions
    @objc private func showStudioWindow() {
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc private func toggleRecording() {
        if isRecording {
            stopRecordingSession(restoreWindow: true)
        } else {
            let res = startRecordingSession()
            if (res["ok"] as? Bool) == false {
                showStudioWindow()
                showPermissionsGuide()
            }
        }
    }

    @objc private func triggerSingleCapture() {
        performSingleStepCapture { [weak self] res in
            if (res["ok"] as? Bool) == false {
                self?.showStudioWindow()
                self?.showPermissionsGuide()
            }
        }
    }

    @objc private func triggerNewGuide() {
        showStudioWindow()
        webView?.evaluateJavaScript("window.stepcastCreateNewGuide && window.stepcastCreateNewGuide();", completionHandler: nil)
    }

    @objc private func triggerExportHtml() {
        showStudioWindow()
        webView?.evaluateJavaScript("window.stepcastTriggerExportHtml && window.stepcastTriggerExportHtml();", completionHandler: nil)
    }

    @objc private func triggerExportPng() {
        showStudioWindow()
        webView?.evaluateJavaScript("window.stepcastTriggerExportPng && window.stepcastTriggerExportPng();", completionHandler: nil)
    }

    @objc private func openUpgradePage() {
        if let url = URL(string: "https://stepcast.meloza.app/#bay-pricing") {
            NSWorkspace.shared.open(url)
        }
    }

    @objc private func showAboutAlert() {
        let alert = NSAlert()
        alert.messageText = "StepCast Desktop Studio"
        alert.informativeText = "Version 0.6.0 (Universal macOS Native)\n\nLocal-first interactive SOP & bug-repro recorder with callout annotations, dark/light interactive player, drag-to-redact masks, offline GIF/WebM export & Pro white-label branding."
        alert.alertStyle = .informational
        alert.runModal()
    }

    @objc private func showPermissionsGuide() {
        let screenOK = CGPreflightScreenCaptureAccess()
        let axOK = AXIsProcessTrusted()

        let alert = NSAlert()
        alert.messageText = "macOS Permissions Status"
        alert.informativeText = """
        • Screen Recording: \(screenOK ? "✅ Granted" : "⚠️ Not granted (required to capture screen)")
        • Accessibility: \(axOK ? "✅ Granted" : "ℹ️ Optional (enables automatic capture on every mouse click)")

        After enabling Screen Recording in System Settings, macOS requires quitting and reopening StepCast once.
        """
        alert.addButton(withTitle: "Open Screen Recording Settings")
        alert.addButton(withTitle: "Open Accessibility Settings")
        alert.addButton(withTitle: "Done")

        let resp = alert.runModal()
        if resp == .alertFirstButtonReturn {
            openPrivacySettings(pane: "screen")
        } else if resp == .alertSecondButtonReturn {
            openPrivacySettings(pane: "accessibility")
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = AppDelegate()
app.delegate = delegate
app.run()
