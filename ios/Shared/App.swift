import SwiftUI
import AVFoundation

@main
struct PitchBlackApp: App {
    init() {
        // Sound plays even with the ring/silent switch on silent.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
    }
    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .background(Color.black)
                .persistentSystemOverlays(.hidden)
                .defersSystemGestures(on: .all)
                .statusBarHidden()
                .preferredColorScheme(.dark)
                // Play can go minutes without a touch, so the screen must not lock itself.
                .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        }
    }
}
