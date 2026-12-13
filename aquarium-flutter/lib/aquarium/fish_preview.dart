import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';
import '../l10n/locale_controller.dart';

class FishPreview extends StatefulWidget {
  const FishPreview({
    super.key,
    required this.id,
    required this.view,
    required this.paused,
  });
  final String id;
  final String view;
  final bool paused;
  @override
  State<FishPreview> createState() => _FishPreviewState();
}

class _FishPreviewState extends State<FishPreview> with WidgetsBindingObserver {
  WebViewController? controller;
  bool ready = false, failed = false, active = true;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(_initialize());
  }

  Future<void> _initialize() async {
    try {
      final params = Platform.isIOS
          ? WebKitWebViewControllerCreationParams()
          : const PlatformWebViewControllerCreationParams();
      controller = WebViewController.fromPlatformCreationParams(params);
      await controller!.setJavaScriptMode(JavaScriptMode.unrestricted);
      await controller!.setBackgroundColor(Colors.transparent);
      await controller!.enableZoom(false);
      await controller!.addJavaScriptChannel(
        'FishPreviewBridge',
        onMessageReceived: (message) {
          if (!mounted) return;
          final event = jsonDecode(message.message) as Map<String, dynamic>;
          if (event['type'] == 'ready') {
            unawaited(_update());
            setState(() => ready = true);
          } else if (event['type'] == 'error') {
            setState(() => failed = true);
          }
        },
      );
      await controller!.setNavigationDelegate(
        NavigationDelegate(
          onPageFinished: (_) => unawaited(_update()),
          onNavigationRequest: (request) =>
              [
                'file',
                'about',
                'data',
              ].contains(Uri.tryParse(request.url)?.scheme)
              ? NavigationDecision.navigate
              : NavigationDecision.prevent,
          onWebResourceError: (error) {
            if (mounted && error.isForMainFrame != false) {
              setState(() => failed = true);
            }
          },
        ),
      );
      if (!mounted) return;
      await controller!.loadFlutterAsset('assets/aquarium/preview.html');
      if (mounted) setState(() {});
    } catch (_) {
      if (mounted) setState(() => failed = true);
    }
  }

  Future<void> _update() async {
    await _command({
      'id': widget.id,
      'view': widget.view,
      'paused': widget.paused,
      'active': active,
    });
  }

  Future<void> _command(Map<String, Object> command) async {
    try {
      await controller?.runJavaScript(
        'window.fishPreviewApp?.command(${jsonEncode(command)});',
      );
    } catch (_) {
      if (mounted) setState(() => failed = true);
    }
  }

  @override
  void didUpdateWidget(covariant FishPreview oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Only changed fields are sent so pausing does not rebuild the model.
    final command = <String, Object>{};
    if (oldWidget.id != widget.id) command['id'] = widget.id;
    if (oldWidget.view != widget.view) command['view'] = widget.view;
    if (oldWidget.paused != widget.paused) command['paused'] = widget.paused;
    if (ready && command.isNotEmpty) {
      unawaited(_command(command));
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    active = state == AppLifecycleState.resumed;
    unawaited(_command({'active': active}));
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    unawaited(_release());
    super.dispose();
  }

  Future<void> _release() async {
    try {
      await controller?.runJavaScript('window.fishPreviewApp?.dispose();');
    } catch (_) {
      // The platform view may already have detached during route dismissal.
    }
  }

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      if (controller != null && !failed)
        Positioned.fill(child: WebViewWidget(controller: controller!)),
      if (!ready || failed)
        Positioned.fill(
          child: const {'butterfly', 'anthias'}.contains(widget.id)
              ? Icon(
                  Icons.set_meal,
                  size: 48,
                  color: widget.id == 'butterfly'
                      ? const Color(0xffe9bd36)
                      : const Color(0xffe88747),
                )
              : Image.asset(
                  'assets/fish/${widget.id}.webp',
                  fit: BoxFit.contain,
                ),
        ),
      if (failed)
        Positioned(
          bottom: 8,
          left: 0,
          right: 0,
          child: Text(
            context.strings.previewUnavailable,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 11),
          ),
        ),
    ],
  );
}
