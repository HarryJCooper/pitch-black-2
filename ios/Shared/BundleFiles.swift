import WebKit

/// Serves the app's own `web` folder, because the games fetch their sound and file:// blocks fetch.
final class BundleFiles: NSObject, WKURLSchemeHandler {
    static let home = URL(string: "pitchblack://localhost/index.html")!
    private let root = Bundle.main.resourceURL!.appendingPathComponent("web").standardizedFileURL
    private static let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
        "json": "application/json", "wasm": "application/wasm", "mp3": "audio/mpeg", "flac": "audio/flac", "wav": "audio/wav",
        "txt": "text/plain; charset=utf-8", "md": "text/plain; charset=utf-8", "woff2": "font/woff2", "woff": "font/woff", "ttf": "font/ttf", "svg": "image/svg+xml", "png": "image/png"]

    func webView(_ v: WKWebView, start t: WKURLSchemeTask) {
        guard let url = t.request.url else { return }
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        let file = root.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            return reply(t, url, 404, ["Content-Type": "text/plain"], Data())
        }
        var head = ["Content-Type": Self.types[file.pathExtension.lowercased()] ?? "application/octet-stream",
                    "Accept-Ranges": "bytes", "Cache-Control": "no-store"]
        // <audio> asks for byte ranges.
        if let r = t.request.value(forHTTPHeaderField: "Range"), r.hasPrefix("bytes=") {
            let p = r.dropFirst(6).split(separator: "-", maxSplits: 1, omittingEmptySubsequences: false).map { Int($0) }
            let from = p.first.flatMap { $0 } ?? 0, to = min((p.count > 1 ? p[1] : nil) ?? data.count - 1, data.count - 1)
            if from <= to {
                head["Content-Range"] = "bytes \(from)-\(to)/\(data.count)"
                return reply(t, url, 206, head, data.subdata(in: from..<(to + 1)))
            }
        }
        reply(t, url, 200, head, data)
    }

    private func reply(_ t: WKURLSchemeTask, _ url: URL, _ code: Int, _ head: [String: String], _ body: Data) {
        var h = head; h["Content-Length"] = String(body.count)
        t.didReceive(HTTPURLResponse(url: url, statusCode: code, httpVersion: "HTTP/1.1", headerFields: h)!)
        t.didReceive(body)
        t.didFinish()
    }

    func webView(_ v: WKWebView, stop t: WKURLSchemeTask) {}
}
