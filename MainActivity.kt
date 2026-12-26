package probe
import android.app.*
import android.content.*
import android.net.Uri
import android.os.Bundle
import android.widget.*
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.session.*

class MainActivity : Activity() {
    private var player: MediaController? = null
    private lateinit var status: TextView
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; fitsSystemWindows = true; setPadding(32, 32, 32, 32) }
        status = TextView(this).apply { text = "Выбери два аудиофайла" }
        box.addView(status)
        fun button(t: String, f: () -> Unit) = box.addView(Button(this).apply { text = t; setOnClickListener { f() } })
        button("1. Выбрать 2 файла") {
            startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).setType("audio/*").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true), 1)
        }
        button("Играть") { player?.play() }
        button("Пауза") { player?.pause() }
        button("Следующий") { player?.seekToNext() }
        button("Сохранить журнал") {
            startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).setType("text/plain").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE, "audioprobe.txt"), 2)
        }
        button("Очистить журнал") { Diag.clear(this) }
        setContentView(box)
        requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 0)
        getSystemService(ActivityManager::class.java).getHistoricalProcessExitReasons(packageName, 0, 1).forEach {
            Diag.add(this, "Прошлое завершение процесса: reason=${it.reason} ${it.description} время=${java.util.Date(it.timestamp)}")
        }
        val future = MediaController.Builder(this, SessionToken(this, ComponentName(this, PlayService::class.java))).buildAsync()
        future.addListener({ player = future.get() }, mainExecutor)
    }
    override fun onActivityResult(request: Int, result: Int, data: Intent?) {
        if (result != RESULT_OK || data == null) return
        if (request == 2) {
            contentResolver.openOutputStream(data.data!!)?.use {
                it.write(("Android ${android.os.Build.VERSION.RELEASE}, ${android.os.Build.MODEL}\n" + Diag.read(this)).toByteArray())
            }
            return
        }
        val clip = data.clipData
        val uris: List<Uri> = if (clip != null) (0 until clip.itemCount).map { clip.getItemAt(it).uri } else listOfNotNull(data.data)
        uris.forEach { contentResolver.takePersistableUriPermission(it, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
        val items = uris.take(2).mapIndexed { i, u ->
            MediaItem.Builder().setMediaId(u.toString()).setMediaMetadata(MediaMetadata.Builder().setTitle("Тест ${i + 1}").build()).build()
        }
        player?.let { it.setMediaItems(items); it.prepare(); it.play(); status.text = "Играет файлов: ${items.size}, по кругу" }
    }
}
