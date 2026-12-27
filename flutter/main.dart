// المصباح إعلانات — Android app shell around the web app (same screens, real app behaviour).
// Notifications: a small Android background job (in MainActivity.kt / NoticeWorker.kt, written by patch_android.py)
// reads data/notices.json from your repo every 15 minutes and shows the new ones.
import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:gal/gal.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

// The web app lives on GitHub Pages, so updates there reach the app without rebuilding it.
const String kAppUrl = String.fromEnvironment('APP_URL', defaultValue: 'https://mesbah055666-lang.github.io/almisbah-ads-app/');
const Color kBg = Color(0xFFF2F3FF);
const Color kBlue = Color(0xFF3120FF);

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: kBlue, statusBarIconBrightness: Brightness.light,
    systemNavigationBarColor: Colors.white, systemNavigationBarIconBrightness: Brightness.dark,
  ));
  runApp(const MisbahApp());
}

class MisbahApp extends StatelessWidget {
  const MisbahApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'المصباح إعلانات',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: kBlue, brightness: Brightness.light), scaffoldBackgroundColor: kBg),
        home: const Shell(),
      );
}

class Shell extends StatefulWidget {
  const Shell({super.key});
  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  static const _native = MethodChannel('misbah/native');
  late final WebViewController _c;
  bool _splash = true;
  bool _offline = false;

  @override
  void initState() {
    super.initState();
    _native.setMethodCallHandler((call) async {   // a notification was tapped while the app is open
      if (call.method == 'link') {
        final h = _hashFrom(call.arguments as String?);
        if (h.isNotEmpty) await _c.runJavaScript('location.hash = ${jsonEncode(h)};');
      }
    });
    _c = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(kBg)
      ..addJavaScriptChannel('MisbahNative', onMessageReceived: (m) => _onBridge(m.message))
      ..setNavigationDelegate(NavigationDelegate(
        onPageStarted: (_) => setState(() { _offline = false; }),
        onPageFinished: (_) { setState(() { _splash = false; }); _c.runJavaScript("window.misbahCaps = ['savevid']"); },   // what this version of the app can do
        onWebResourceError: (e) { if (e.isForMainFrame ?? true) setState(() { _offline = true; }); },
        onNavigationRequest: (req) {
          final u = Uri.parse(req.url);
          if (!req.isMainFrame) return NavigationDecision.navigate;   // pieces inside a page (sign-in checks, captchas)
          bool on(String d) => u.host == d || u.host.endsWith('.$d');
          // the whole Salla / Snapchat sign-in stays inside, so 'connect' comes back to the app
          final inApp = u.host == Uri.parse(kAppUrl).host || on('salla.sa') || on('salla.dev') || on('salla.network') || on('salla.partners') || on('snapchat.com') || on('snap.com') || u.scheme == 'blob' || u.scheme == 'data' || u.scheme == 'about';
          if (inApp) return NavigationDecision.navigate;
          launchUrl(u, mode: LaunchMode.externalApplication);   // product pages, GitHub… open outside
          return NavigationDecision.prevent;
        },
      ));
    final p = _c.platform;
    if (p is AndroidWebViewController) {
      AndroidWebViewController.enableDebugging(false);
      p.setMediaPlaybackRequiresUserGesture(false);
      p.setOnShowFileSelector(_pickFiles);
    }
    _open();
  }

  Future<void> _open() async {   // opened from a notification? go straight to that ad
    String? first;
    try { first = await _native.invokeMethod<String>('initial'); } catch (_) {}
    _c.loadRequest(Uri.parse(kAppUrl + _hashFrom(first)));
  }

  // misbah://app/ad/ID  ->  '#ad/ID'
  String _hashFrom(String? link) {
    if (link == null || !link.startsWith('misbah:')) return '';
    final r = link.replaceFirst(RegExp(r'^misbah://app/?'), '');
    return r.isEmpty ? '' : '#${Uri.decodeComponent(r)}';
  }

  Future<List<String>> _pickFiles(FileSelectorParams params) async {
    final res = await FilePicker.platform.pickFiles(type: FileType.any, allowMultiple: params.mode == FileSelectorMode.openMultiple);
    if (res == null) return [];
    return res.files.where((f) => f.path != null).map((f) => Uri.file(f.path!).toString()).toList();
  }

  // Messages from the web app.
  Future<void> _onBridge(String raw) async {
    try {
      final m = jsonDecode(raw) as Map<String, dynamic>;
      switch (m['type']) {
        case 'cfg':        // your GitHub details, so the background check can read new notices
          await _native.invokeMethod('cfg', {'owner': m['owner'], 'repo': m['repo'], 'token': m['token']});
          break;
        case 'logout':
          await _native.invokeMethod('logout');
          break;
        case 'notif':      // ask Android for permission to show notifications (Android 13+)
          final st = await Permission.notification.request();
          await _native.invokeMethod('check');
          await _c.runJavaScript('window.misbahNotif && window.misbahNotif(${jsonEncode(st.isGranted ? 'on' : 'denied')})');
          break;
        case 'notif_state':
          final g = await Permission.notification.isGranted;
          await _c.runJavaScript('window.misbahNotif && window.misbahNotif(${jsonEncode(g ? 'on' : 'off')})');
          break;
        case 'check':
          await _native.invokeMethod('check');
          break;
        case 'save':       // save an ad video to the phone's gallery
          final dir = await getTemporaryDirectory();
          final name = (m['name'] as String? ?? 'misbah-ad.mp4').replaceAll(RegExp(r'[\\/:*?"<>|]'), '');
          final f = File('${dir.path}/$name');
          await f.writeAsBytes(base64Decode(m['data'] as String));
          if (!await Gal.hasAccess()) await Gal.requestAccess();
          await Gal.putVideo(f.path, album: 'المصباح إعلانات');
          _toast('تم حفظ الفيديو في معرض الصور ✓');
          break;
        case 'savevid':    // the app downloads the video straight to a file, so big videos never pass through memory
        {
          final dir = await getTemporaryDirectory();
          final name = (m['name'] as String? ?? 'misbah-ad.mp4').replaceAll(RegExp(r'[\\/:*?"<>|]'), '');
          final f = File('${dir.path}/$name');
          var ok = false;
          try {
            final http = HttpClient();
            final rq = await http.getUrl(Uri.parse(m['url'] as String));
            final tok = m['token'] as String? ?? '';
            if (tok.isNotEmpty) rq.headers.set('Authorization', 'Bearer $tok');
            rq.headers.set('Accept', 'application/vnd.github.raw');
            final rs = await rq.close();
            if (rs.statusCode != 200) throw 'HTTP ${rs.statusCode}';
            final total = rs.contentLength; var got = 0, shown = -1;
            final sink = f.openWrite();
            await for (final chunk in rs) {
              sink.add(chunk); got += chunk.length;
              if (total > 0) { final pc = (got * 100 ~/ total) ~/ 10 * 10; if (pc != shown) { shown = pc; _c.runJavaScript('window.misbahSaveProgress && window.misbahSaveProgress($pc)'); } }
            }
            await sink.close(); http.close();
            if (!await Gal.hasAccess()) await Gal.requestAccess();
            await Gal.putVideo(f.path, album: 'المصباح إعلانات');
            ok = true;
            _toast('تم حفظ الفيديو في معرض الصور ✓');
          } catch (e) {
            _toast('تعذّر حفظ الفيديو: $e');
          } finally {
            if (await f.exists()) await f.delete();
            _c.runJavaScript('window.misbahSaved && window.misbahSaved(${ok ? 'true' : 'false'})');
          }
        }
          break;
        case 'copy':
          await Clipboard.setData(ClipboardData(text: m['text'] as String? ?? ''));
          _toast('تم النسخ');
          break;
        case 'theme':      // the colour picked in the app's appearance settings, for the status and navigation bars
          Color hex(String? v, Color d) { final h = (v ?? '').replaceAll('#', ''); return h.length == 6 ? Color(int.parse('FF$h', radix: 16)) : d; }
          final dark = m['dark'] == true;
          SystemChrome.setSystemUIOverlayStyle(SystemUiOverlayStyle(
            statusBarColor: hex(m['color'] as String?, kBlue), statusBarIconBrightness: Brightness.light,
            systemNavigationBarColor: hex(m['nav'] as String?, Colors.white), systemNavigationBarIconBrightness: dark ? Brightness.light : Brightness.dark,
          ));
          break;
        case 'open':
          launchUrl(Uri.parse(m['url'] as String), mode: LaunchMode.externalApplication);
          break;
      }
    } catch (e) {
      _toast('حدث خطأ: $e');
    }
  }

  void _toast(String s) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(s, textDirection: TextDirection.rtl)));

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        try {
          final closed = await _c.runJavaScriptReturningResult(
            "(() => {const e=document.getElementById('clockEdit'); if(!e || e.hidden) return false; document.getElementById('cancelClock').click(); return true;})()");
          if (closed == true || closed == 'true') return;
        } catch (_) {}
        if (!mounted) return;
        if (await _c.canGoBack()) { _c.goBack(); } else { SystemNavigator.pop(); }
      },
      child: Scaffold(
        body: SafeArea(
          child: Stack(children: [
            WebViewWidget(controller: _c),
            IgnorePointer(
              ignoring: !_splash,
              child: AnimatedOpacity(
                opacity: _splash ? 1 : 0, duration: const Duration(milliseconds: 350),
                child: Container(
                  color: Colors.white, alignment: Alignment.center,
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    Image.asset('assets/icon.png', width: 220, height: 220),
                    const SizedBox(height: 28),
                    const SizedBox(width: 26, height: 26, child: CircularProgressIndicator(strokeWidth: 3, color: kBlue)),
                  ]),
                ),
              ),
            ),
            if (_offline)
              Container(
                color: kBg, alignment: Alignment.center, padding: const EdgeInsets.all(32),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  const Text('لا يوجد اتصال بالإنترنت', style: TextStyle(fontSize: 18, color: Color(0xFF14123A)), textDirection: TextDirection.rtl),
                  const SizedBox(height: 16),
                  FilledButton(onPressed: () => _c.reload(), child: const Text('جرّب مرة ثانية')),
                ]),
              ),
          ]),
        ),
      ),
    );
  }
}
