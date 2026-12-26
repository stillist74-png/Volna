package probe
import android.content.Context
import java.io.File
import java.text.SimpleDateFormat
import java.util.*
object Diag {
    private fun file(c: Context) = File(c.filesDir, "diag.txt")
    @Synchronized fun add(c: Context, s: String) {
        val f = file(c)
        if (f.length() > 1_000_000) f.writeText(f.readText().takeLast(500_000))
        f.appendText(SimpleDateFormat("dd.MM HH:mm:ss.SSS", Locale.US).format(Date()) + " " + s + "\n")
    }
    @Synchronized fun read(c: Context) = if (file(c).exists()) file(c).readText() else ""
    @Synchronized fun clear(c: Context) { file(c).delete() }
}
