package app.oneaquarium.one_aquarium

import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val preferences = getSharedPreferences("aquarium_settings", MODE_PRIVATE)
        MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            "app.oneaquarium/preferences"
        ).setMethodCallHandler { call, result ->
            when (call.method) {
                "getLanguage" -> result.success(preferences.getString("language", null))
                "setLanguage" -> {
                    val code = call.argument<String>("language")
                    if (!call.hasArgument("language") ||
                        (code != null && code !in listOf("zh", "en", "ja"))) {
                        result.error("INVALID_LANGUAGE", "Unsupported language", null)
                    } else {
                        val saved = preferences.edit().putString("language", code).commit()
                        if (saved) result.success(null)
                        else result.error("SAVE_FAILED", "Language could not be saved", null)
                    }
                }
                "get" -> {
                    val revealed = preferences.getBoolean("easterEggRevealed", false)
                    result.success(mapOf(
                        "revealed" to revealed,
                        "enabled" to (revealed && preferences.getBoolean("easterEggEnabled", false))
                    ))
                }
                "set" -> {
                    val revealed = call.argument<Boolean>("revealed")
                    val enabled = call.argument<Boolean>("enabled")
                    if (revealed == null || enabled == null) {
                        result.error("INVALID_SETTINGS", "Invalid local settings", null)
                    } else {
                        val saved = preferences.edit()
                            .putBoolean("easterEggRevealed", revealed)
                            .putBoolean("easterEggEnabled", revealed && enabled)
                            .commit()
                        if (saved) result.success(null)
                        else result.error("SAVE_FAILED", "Settings could not be saved", null)
                    }
                }
                else -> result.notImplemented()
            }
        }
    }

    override fun onResume() {
        super.onResume()
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    override fun onPause() {
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        super.onPause()
    }
}
