"""Run after `flutter create`: permissions, app name, links from notifications, background notice check, icons."""
import glob, os, re, subprocess, sys

# ---- AndroidManifest
p = 'android/app/src/main/AndroidManifest.xml'
s = open(p, encoding='utf-8').read()
perms = ['android.permission.INTERNET', 'android.permission.ACCESS_NETWORK_STATE', 'android.permission.POST_NOTIFICATIONS']
add = ''.join(f'    <uses-permission android:name="{x}"/>\n' for x in perms if x not in s)
add += '    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29"/>\n'
s = s.replace('<application', add + '    <application', 1)
name = 'المصباح إعلانات'
for f in ('app_name.txt', '../app_name.txt', 'ci/app_name.txt'):
    if os.path.exists(f):
        name = open(f, encoding='utf-8').read().strip()[:30] or name
        break
name = name.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')
s = re.sub(r'android:label="[^"]*"', f'android:label="{name}"', s, count=1)
q = ('    <queries>\n        <intent>\n            <action android:name="android.intent.action.VIEW"/>\n'
     '            <data android:scheme="https"/>\n        </intent>\n    </queries>\n')
if 'android:scheme="https"' not in s:
    s = s.replace('</manifest>', q + '</manifest>')
link = ('            <intent-filter>\n                <action android:name="android.intent.action.VIEW"/>\n'
        '                <category android:name="android.intent.category.DEFAULT"/>\n                <category android:name="android.intent.category.BROWSABLE"/>\n'
        '                <data android:scheme="misbah" android:host="app"/>\n            </intent-filter>\n'
        '            <meta-data android:name="flutter_deeplinking_enabled" android:value="false"/>\n')
if 'android:scheme="misbah"' not in s:
    s = s.replace('</activity>', link + '        </activity>', 1)
open(p, 'w', encoding='utf-8').write(s)
print(s)

# ---- Gradle: Android WorkManager for the 15-minute notice check
for g in glob.glob('android/app/build.gradle*'):
    t = open(g, encoding='utf-8').read()
    if 'androidx.work' not in t:
        dep = ('\ndependencies {\n    implementation("androidx.work:work-runtime:2.8.1")\n}\n' if g.endswith('.kts')
               else '\ndependencies {\n    implementation "androidx.work:work-runtime:2.8.1"\n}\n')
        open(g, 'a', encoding='utf-8').write(dep)
        print('gradle patched:', g)

# ---- Kotlin: MainActivity (links + settings channel) and NoticeWorker (background check)
for f in glob.glob('android/app/src/main/kotlin/**/MainActivity.kt', recursive=True):
    pkg = re.search(r'^package\s+([\w.]+)', open(f, encoding='utf-8').read(), re.M).group(1)
    folder = os.path.dirname(f)
    open(f, 'w', encoding='utf-8').write(f'''package {pkg}

import android.content.Context
import android.content.Intent
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequest
import androidx.work.PeriodicWorkRequest
import androidx.work.WorkManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.util.concurrent.TimeUnit

class MainActivity : FlutterActivity() {{
    private var channel: MethodChannel? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {{
        super.configureFlutterEngine(flutterEngine)
        channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "misbah/native").also {{ ch ->
            ch.setMethodCallHandler {{ call, result ->
                val prefs = applicationContext.getSharedPreferences("misbah", Context.MODE_PRIVATE)
                when (call.method) {{
                    "initial" -> result.success(intent?.dataString)
                    "cfg" -> {{
                        val changed = prefs.getString("token", "") != (call.argument<String>("token") ?: "")
                        prefs.edit()
                            .putString("owner", call.argument<String>("owner") ?: "")
                            .putString("repo", call.argument<String>("repo") ?: "")
                            .putString("token", call.argument<String>("token") ?: "")
                            .apply()
                        schedule(changed)
                        result.success(true)
                    }}
                    "logout" -> {{
                        prefs.edit().clear().apply()
                        WorkManager.getInstance(applicationContext).cancelUniqueWork("misbah-notices")
                        result.success(true)
                    }}
                    "check" -> {{
                        WorkManager.getInstance(applicationContext).enqueue(OneTimeWorkRequest.Builder(NoticeWorker::class.java).build())
                        result.success(true)
                    }}
                    else -> result.notImplemented()
                }}
            }}
        }}
    }}

    private fun schedule(replace: Boolean) {{
        val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
        val req = PeriodicWorkRequest.Builder(NoticeWorker::class.java, 15, TimeUnit.MINUTES).setConstraints(net).build()
        WorkManager.getInstance(applicationContext).enqueueUniquePeriodicWork(
            "misbah-notices", if (replace) ExistingPeriodicWorkPolicy.REPLACE else ExistingPeriodicWorkPolicy.KEEP, req)
    }}

    override fun onNewIntent(intent: Intent) {{
        super.onNewIntent(intent)
        setIntent(intent)
        channel?.invokeMethod("link", intent.dataString)
    }}
}}
''')
    open(os.path.join(folder, 'NoticeWorker.kt'), 'w', encoding='utf-8').write(f'''package {pkg}

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL

/** Reads data/notices.json from your GitHub repo and shows the new ones as phone notifications. */
class NoticeWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {{
    override fun doWork(): Result {{
        val prefs = applicationContext.getSharedPreferences("misbah", Context.MODE_PRIVATE)
        val owner = prefs.getString("owner", "") ?: ""
        val repo = prefs.getString("repo", "") ?: ""
        val token = prefs.getString("token", "") ?: ""
        if (owner.isEmpty() || repo.isEmpty() || token.isEmpty()) return Result.success()
        // A failed schedule check must not prevent notice delivery.
        try {{ ScheduleCheck.check(owner, repo, token, prefs) }} catch (_: Exception) {{ }}
        return try {{
            val c = URL("https://api.github.com/repos/$owner/$repo/contents/data/notices.json?ref=main").openConnection() as HttpURLConnection
            c.setRequestProperty("Authorization", "Bearer $token")
            c.setRequestProperty("Accept", "application/vnd.github.raw")
            c.setRequestProperty("User-Agent", "misbah-app")
            c.connectTimeout = 20000; c.readTimeout = 20000
            if (c.responseCode != 200) return Result.success()
            val arr = JSONArray(c.inputStream.bufferedReader().readText())
            val last = prefs.getString("last", "") ?: ""
            var newest = last
            for (i in 0 until arr.length()) {{
                val o = arr.getJSONObject(i)
                val id = o.optString("id")
                if (id > newest) newest = id
                if (last.isNotEmpty() && id > last) show(id, o.optString("title"), o.optString("body"), o.optString("hash"))
            }}
            prefs.edit().putString("last", newest).apply()     // first run: remember where we are, show nothing old
            Result.success()
        }} catch (e: Exception) {{
            Result.retry()
        }}
    }}

    private fun show(id: String, title: String, body: String, hash: String) {{
        val nm = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel("misbah") == null) {{
            nm.createNotificationChannel(NotificationChannel("misbah", "إعلانات المصباح", NotificationManager.IMPORTANCE_HIGH))
        }}
        val link = "misbah://app/" + hash.removePrefix("#")
        val open = Intent(Intent.ACTION_VIEW, Uri.parse(link)).setPackage(applicationContext.packageName)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0)
        val pi = PendingIntent.getActivity(applicationContext, id.hashCode(), open, flags)
        @Suppress("DEPRECATION")
        val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(applicationContext, "misbah") else Notification.Builder(applicationContext)
        val n = b.setSmallIcon(applicationContext.applicationInfo.icon)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(Notification.BigTextStyle().bigText(body))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build()
        try {{ nm.notify(id.hashCode(), n) }} catch (e: SecurityException) {{ }}   // notifications not allowed yet
    }}
}}
''')
    with open('ScheduleCheck.kt', encoding='utf-8') as src, open(os.path.join(folder, 'ScheduleCheck.kt'), 'w', encoding='utf-8') as dst:
        dst.write(f'package {pkg}\n\n' + src.read())
    print('Kotlin written in', folder)

# ---- app icon: adaptive layers from assets/icon.png
try:
    from PIL import Image
except ImportError:
    subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '--user', '--break-system-packages', 'pillow'])
    import site, importlib; sys.path.append(site.getusersitepackages()); importlib.invalidate_caches()
    from PIL import Image

src = Image.open('assets/icon.png').convert('RGBA')
S = 1024
src = src.resize((S, S), Image.LANCZOS)
bg = Image.new('RGBA', (S, S), (255, 255, 255, 255))
inner = src.resize((int(S * 0.63), int(S * 0.63)), Image.LANCZOS)   # logo as big as the launcher allows
bg.alpha_composite(inner, ((S - inner.width) // 2, (S - inner.height) // 2))
bg.save('assets/icon_bg.png')
Image.new('RGBA', (S, S), (0, 0, 0, 0)).save('assets/icon_fg.png')
src.save('assets/icon.png')
print('icons ready')
