import android.content.SharedPreferences
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import java.text.SimpleDateFormat

/** WorkManager is a backup clock only. The server decides whether to prepare,
 * remind or publish from the current settings and approval state. */
internal object ScheduleCheck {
    @Synchronized fun check(owner: String, repo: String, token: String, prefs: SharedPreferences) {
        val now = System.currentTimeMillis()
        val marker = "schedule/$owner/$repo"
        if (now - prefs.getLong(marker, 0L) in 0L..540000L) return
        val base = "https://api.github.com/repos/$owner/$repo"
        fun open(path: String): HttpURLConnection {
            val conn = URL(base + path).openConnection() as HttpURLConnection
            conn.setRequestProperty("Authorization", "Bearer $token")
            conn.setRequestProperty("User-Agent", "misbah-app")
            conn.connectTimeout = 10000
            conn.readTimeout = 12000
            conn.useCaches = false
            return conn
        }
        fun read(file: String): JSONObject {
            val conn = open("/contents/data/$file.json?ref=main")
            try {
                conn.setRequestProperty("Accept", "application/vnd.github.raw")
                return JSONObject(conn.inputStream.bufferedReader().use { it.readText() })
            } finally { conn.disconnect() }
        }
        val settings = read("settings")
        if (settings.optBoolean("paused")) return
        val times = settings.optJSONArray("publish_times") ?: return
        val days = settings.optJSONArray("days")
        val zone = TimeZone.getTimeZone(settings.optString("timezone", "Asia/Riyadh"))
        val format = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).apply { timeZone = zone }
        val prep = (settings.optDouble("prep_hours", 3.0).coerceIn(0.5,12.0)*3600000).toLong()
        val state by lazy { read("state") }
        fun due(): Boolean {
            for (offset in -1..1) {
                val day = Calendar.getInstance(zone).apply { timeInMillis = now; add(Calendar.DATE, offset) }
                val weekday = (day.get(Calendar.DAY_OF_WEEK)+5)%7
                if (days != null && days.length()>0 && (0 until days.length()).none { days.optInt(it)==weekday }) continue
                for (i in 0 until times.length()) {
                    val key = format.format(day.time).take(10)+" "+times.getString(i)
                    val delta = now - (format.parse(key)?.time ?: continue)
                    if (delta < -prep || delta >= 10800000L) continue
                    val aid = state.optJSONObject("slots")?.optString(key,"") ?: ""
                    if (aid.isEmpty() && delta < 2700000L) return true
                    if (delta < 0 || !aid.matches(Regex("[0-9]{8}-[a-f0-9]{6}"))) continue
                    val provider = if (settings.optString("snap_provider") == "bulkpublish") "bulkpublish" else "snap"
                    if (state.optJSONObject("connected")?.has(provider) != true) continue
                    val ad = read("ads/$aid/meta")
                    if (ad.optBoolean("deleted")) continue
                    val status = ad.optString("status")
                    if (status=="failed" && ad.optString("failed_action")=="publish" && ad.optInt("retries")<2) return true
                    if (status!="approved" && status!="ready") continue
                    if (ad.optBoolean("approved") || settings.optString("mode")=="auto" ||
                        settings.optString("if_no_review")=="auto" || state.optJSONObject("reminded")?.has(key)!=true) return true
                }
            }
            return false
        }
        if (!due()) return
        val conn = open("/actions/workflows/misbah.yml/dispatches")
        try {
            conn.requestMethod = "POST"
            conn.doOutput = true
            conn.setRequestProperty("Content-Type","application/json")
            val body = JSONObject().put("ref","main").put("inputs",JSONObject().put("action","check"))
            conn.outputStream.use { it.write(body.toString().toByteArray()) }
            if (conn.responseCode in 200..299) prefs.edit().putLong(marker,now).apply()
        } finally { conn.disconnect() }
    }
}
