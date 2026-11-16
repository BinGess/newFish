import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';
import '../ui/aquarium_theme.dart';
import 'aquarium_session.dart';
import '../l10n/app_notice.dart';
import '../l10n/locale_controller.dart';

class AquariumRenderer extends StatefulWidget {
  const AquariumRenderer({super.key, required this.session});
  final AquariumSession session;

  @override
  State<AquariumRenderer> createState() => AquariumRendererState();
}

class AquariumRendererState extends State<AquariumRenderer> {
  late final WebViewController controller;

  @override
  void initState() {
    super.initState();
    final PlatformWebViewControllerCreationParams params = Platform.isIOS
        ? WebKitWebViewControllerCreationParams(
            allowsInlineMediaPlayback: true,
            mediaTypesRequiringUserAction: const <PlaybackMediaTypes>{},
          )
        : const PlatformWebViewControllerCreationParams();
    controller = WebViewController.fromPlatformCreationParams(params);
    widget.session.attach(
      (command) => controller.runJavaScript(
        'window.aquariumApp.command(${jsonEncode(command)}).catch(function(e){'
        'AquariumBridge.postMessage(JSON.stringify({type:"commandError",requestId:${command['requestId']},code:e.code||"actionFailed"}));});',
      ),
      () async => (await controller.runJavaScriptReturningResult(
        'JSON.stringify(window.aquariumApp.inspect())',
      )).toString(),
    );
    _initialize();
  }

  Future<void> _initialize() async {
    try {
      await controller.setJavaScriptMode(JavaScriptMode.unrestricted);
      await controller.setBackgroundColor(AquariumTheme.water);
      await controller.enableZoom(false);
      await controller.addJavaScriptChannel(
        'AquariumBridge',
        onMessageReceived: (message) {
          widget.session.handleEvent(message.message);
        },
      );
      await controller.setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (request) =>
              [
                'file',
                'about',
                'data',
              ].contains(Uri.tryParse(request.url)?.scheme)
              ? NavigationDecision.navigate
              : NavigationDecision.prevent,
          onWebResourceError: (error) {
            if (error.isForMainFrame != false) {
              widget.session.fail(const AppNotice(NoticeCode.loadFailed));
            }
          },
        ),
      );
      if (controller.platform is AndroidWebViewController) {
        await (controller.platform as AndroidWebViewController)
            .setMediaPlaybackRequiresUserGesture(false);
      }
      await reload();
    } catch (_) {
      widget.session.fail(const AppNotice(NoticeCode.openFailed));
    }
  }

  Future<void> reload() async {
    widget.session.reset();
    await controller.loadFlutterAsset('assets/aquarium/index.html');
  }

  @override
  Widget build(BuildContext context) => Semantics(
    label: context.strings.aquariumAccessibility,
    image: true,
    child: ExcludeSemantics(child: WebViewWidget(controller: controller)),
  );
}
