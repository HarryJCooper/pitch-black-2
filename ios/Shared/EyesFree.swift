import AVFoundation
import UIKit
import WebKit

/// From Play until the title page, VoiceOver hands every touch straight to the
/// game, which reads its own controls, choices and pause page in recorded voices.
/// On the title and settings pages VoiceOver reads the page as usual.
final class GameWebView: WKWebView {
    var playing = false {
        didSet { if playing != oldValue { surfaceChanged() } }
    }
    private var direct: Bool { playing && UIAccessibility.isVoiceOverRunning }

    override var isAccessibilityElement: Bool {
        get { direct || super.isAccessibilityElement }
        set { super.isAccessibilityElement = newValue }
    }
    override var accessibilityTraits: UIAccessibilityTraits {
        get { direct ? .allowsDirectInteraction : super.accessibilityTraits }
        set { super.accessibilityTraits = newValue }
    }
    override var accessibilityLabel: String? {
        get { direct ? "Game" : super.accessibilityLabel }
        set { super.accessibilityLabel = newValue }
    }
    func surfaceChanged() {
        // The game makes its own sound, so VoiceOver stays quiet under the finger.
        accessibilityDirectTouchOptions = direct ? .silentOnTouch : []
        guard UIAccessibility.isVoiceOverRunning else { return }
        UIAccessibility.post(notification: .screenChanged, argument: direct ? self : nil)
    }
}

/// Speaks the words the game has no recording for, such as menus and the
/// explanation of each control. With VoiceOver on it uses the player's own
/// VoiceOver voice and speed.
final class EyesFree: NSObject, WKScriptMessageHandler, AVSpeechSynthesizerDelegate {
    private let synth = AVSpeechSynthesizer()
    private weak var view: GameWebView?
    private var ids: [ObjectIdentifier: Int] = [:]
    private var observer: NSObjectProtocol?

    init(view: GameWebView) {
        self.view = view
        super.init()
        synth.usesApplicationAudioSession = true
        synth.delegate = self
        observer = NotificationCenter.default.addObserver(forName: UIAccessibility.voiceOverStatusDidChangeNotification,
            object: nil, queue: .main) { [weak self] _ in
            self?.view?.surfaceChanged()
            self?.sendState()
        }
    }
    deinit { if let observer { NotificationCenter.default.removeObserver(observer) } }

    private func sendState() {
        view?.evaluateJavaScript("globalThis.EF?.nativeState({voiceOver:\(UIAccessibility.isVoiceOverRunning)})")
    }

    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, let body = m.body as? [String: Any] else { return }
        if body["ready"] != nil { sendState() }
        if let playing = body["playing"] as? Bool { view?.playing = playing }
        if body["stop"] != nil { ids.removeAll(); synth.stopSpeaking(at: .immediate) }
        if let text = body["say"] as? String, let id = body["id"] as? Int {
            ids.removeAll()
            synth.stopSpeaking(at: .immediate)
            let u = AVSpeechUtterance(string: text)
            u.voice = AVSpeechSynthesisVoice(language: "en-GB")
            u.prefersAssistiveTechnologySettings = true
            ids[ObjectIdentifier(u)] = id
            synth.speak(u)
        }
    }
    func speechSynthesizer(_ s: AVSpeechSynthesizer, didStart u: AVSpeechUtterance) {
        let key = ObjectIdentifier(u)
        DispatchQueue.main.async { [weak self] in
            guard let id = self?.ids[key] else { return }
            self?.view?.evaluateJavaScript("globalThis.EF?.nativeStarted(\(id))")
        }
    }
    func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) {
        let key = ObjectIdentifier(u)
        DispatchQueue.main.async { [weak self] in
            guard let id = self?.ids.removeValue(forKey: key) else { return }
            self?.view?.evaluateJavaScript("globalThis.EF?.nativeSpoken(\(id))")
        }
    }
}
