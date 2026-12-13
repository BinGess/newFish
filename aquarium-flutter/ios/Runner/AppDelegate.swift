import Flutter
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  private var aquariumStore: AquariumStore?
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    // Observe scene notifications so Flutter continues forwarding its lifecycle.
    let notifications = NotificationCenter.default
    notifications.addObserver(
      self, selector: #selector(keepScreenAwake),
      name: UIScene.didActivateNotification, object: nil
    )
    notifications.addObserver(
      self, selector: #selector(restoreAutoLock),
      name: UIScene.willDeactivateNotification, object: nil
    )
    notifications.addObserver(
      self, selector: #selector(restoreAutoLock),
      name: UIScene.didEnterBackgroundNotification, object: nil
    )
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  @objc private func keepScreenAwake(_ notification: Notification) {
    UIApplication.shared.isIdleTimerDisabled = true
  }

  @objc private func restoreAutoLock(_ notification: Notification) {
    UIApplication.shared.isIdleTimerDisabled = false
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    if let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "AquariumPreferences") {
      let channel = FlutterMethodChannel(
        name: "app.oneaquarium/preferences", binaryMessenger: registrar.messenger()
      )
      channel.setMethodCallHandler { call, result in
        let defaults = UserDefaults.standard
        switch call.method {
        case "getLanguage":
          result(defaults.string(forKey: "aquarium.language"))
        case "setLanguage":
          guard let values = call.arguments as? [String: Any] else {
            result(FlutterError(code: "INVALID_LANGUAGE", message: "Invalid language", details: nil))
            return
          }
          if let code = values["language"] as? String {
            guard ["zh", "en", "ja", "ar"].contains(code) else {
              result(FlutterError(code: "INVALID_LANGUAGE", message: "Unsupported language", details: nil))
              return
            }
            defaults.set(code, forKey: "aquarium.language")
          } else if values["language"] is NSNull {
            defaults.removeObject(forKey: "aquarium.language")
          } else {
            result(FlutterError(code: "INVALID_LANGUAGE", message: "Missing language", details: nil))
            return
          }
          result(nil)
        default:
          result(FlutterMethodNotImplemented)
        }
      }
    }
    if let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "AquariumStore") {
      let channel = FlutterMethodChannel(
        name: "app.oneaquarium/purchases", binaryMessenger: registrar.messenger()
      )
      let store = AquariumStore(channel: channel)
      aquariumStore = store
      channel.setMethodCallHandler { [weak store] call, result in
        store?.handle(call, result: result)
      }
      store.start()
    }
  }
}
