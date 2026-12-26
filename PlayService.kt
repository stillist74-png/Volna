package probe
import android.app.ActivityManager
import android.content.*
import android.os.*
import androidx.media3.common.*
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.*
import com.google.common.util.concurrent.Futures

class PlayService : MediaSessionService() {
    private var session: MediaSession? = null
    private val handler = Handler(Looper.getMainLooper())
    private fun log(s: String) {
        val i = ActivityManager.RunningAppProcessInfo(); ActivityManager.getMyMemoryState(i)
        val screen = getSystemService(PowerManager::class.java).isInteractive
        val p = session?.player
        Diag.add(this, "$s | экран=$screen importance=${i.importance} трек=${p?.currentMediaItemIndex} поз=${p?.currentPosition} playWhenReady=${p?.playWhenReady} state=${p?.playbackState}")
    }
    private val screen = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) = log("ЭКРАН " + i.action?.substringAfterLast('.'))
    }
    private val beat = object : Runnable {
        override fun run() { log("пульс"); handler.postDelayed(this, 30_000) }
    }
    private val listener = object : Player.Listener {
        override fun onPlayWhenReadyChanged(play: Boolean, reason: Int) {
            val r = when (reason) {
                Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST -> "команда (кнопка/уведомление)"
                Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_FOCUS_LOSS -> "ПОТЕРЯ АУДИОФОКУСА"
                Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_BECOMING_NOISY -> "отключились наушники/Bluetooth"
                Player.PLAY_WHEN_READY_CHANGE_REASON_REMOTE -> "удалённое устройство"
                Player.PLAY_WHEN_READY_CHANGE_REASON_END_OF_MEDIA_ITEM -> "конец элемента"
                else -> "код $reason"
            }
            log((if (play) "PLAY" else "PAUSE") + ": " + r)
        }
        override fun onPlaybackSuppressionReasonChanged(reason: Int) = log("Приглушение: " + when (reason) {
            Player.PLAYBACK_SUPPRESSION_REASON_NONE -> "снято"
            Player.PLAYBACK_SUPPRESSION_REASON_TRANSIENT_AUDIO_FOCUS_LOSS -> "временная потеря аудиофокуса"
            else -> "код $reason"
        })
        override fun onPlaybackStateChanged(state: Int) = log("Состояние: " + listOf("?", "IDLE", "BUFFERING", "READY", "ENDED")[state])
        override fun onIsPlayingChanged(isPlaying: Boolean) = log("isPlaying=$isPlaying")
        override fun onMediaItemTransition(item: MediaItem?, reason: Int) =
            log("СМЕНА ТРЕКА (" + (if (reason == Player.MEDIA_ITEM_TRANSITION_REASON_AUTO) "авто" else "код $reason") + ")")
        override fun onPlayerError(error: PlaybackException) = log("ОШИБКА ${error.errorCodeName}: ${error.message}")
    }
    override fun onCreate() {
        super.onCreate()
        val attrs = AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build()
        val player = ExoPlayer.Builder(this)
            .setAudioAttributes(attrs, true)
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_LOCAL)
            .build()
        player.repeatMode = Player.REPEAT_MODE_ALL
        player.addListener(listener)
        session = MediaSession.Builder(this, player).setCallback(object : MediaSession.Callback {
            override fun onAddMediaItems(s: MediaSession, c: MediaSession.ControllerInfo, items: MutableList<MediaItem>) =
                Futures.immediateFuture(items.map { it.buildUpon().setUri(it.mediaId).build() }.toMutableList())
        }).build()
        setListener(object : MediaSessionService.Listener {
            override fun onForegroundServiceStartNotAllowedException() = log("СЕРВИС: система запретила запуск foreground")
        })
        val f = IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON)
        registerReceiver(screen, f)
        log("СЕРВИС: создан"); handler.post(beat)
    }
    override fun onGetSession(c: MediaSession.ControllerInfo) = session
    override fun onUpdateNotification(s: MediaSession, startInForegroundRequired: Boolean) {
        log("СЕРВИС: уведомление, нужен foreground=$startInForegroundRequired")
        super.onUpdateNotification(s, startInForegroundRequired)
    }
    override fun onTaskRemoved(rootIntent: Intent?) { log("СЕРВИС: приложение смахнули"); super.onTaskRemoved(rootIntent) }
    override fun onDestroy() {
        log("СЕРВИС: уничтожен"); handler.removeCallbacks(beat); unregisterReceiver(screen)
        session?.player?.release(); session?.release(); session = null
        super.onDestroy()
    }
}
