package app.grabmux.engine

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.extractor.DefaultExtractorsFactory
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** One saved file that can be heard. */
class SoundFile : Record {
  @Field val key: String = ""
  @Field val title: String = ""
  @Field val address: String = ""
}

/**
 * The one player of the app, which is used only from the main thread. It goes from file to file by itself,
 * because the page may sleep while the screen is off. ListenService keeps it going behind other apps.
 */
@OptIn(UnstableApi::class)
internal object Listening {
  private const val STEP_MS = 15_000L
  private const val TELL_IN_FRONT_MS = 1_000L
  private const val TELL_BEHIND_MS = 10_000L

  private val main = Handler(Looper.getMainLooper())
  private val tellAgain = Runnable { news() }
  private val fallAsleep = Runnable {
    player?.pause()
    news(isAsleep = true)
  }

  var player: ExoPlayer? = null
    private set
  var tell: ((String, Map<String, Any>) -> Unit)? = null
  var isInFront = true

  /** Something is heard now, so a notification has to be silent. */
  @Volatile
  var isHeard = false
    private set

  private val listener = object : Player.Listener {
    override fun onEvents(player: Player, events: Player.Events) = news()

    override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
      if (reason == Player.PLAY_WHEN_READY_CHANGE_REASON_END_OF_MEDIA_ITEM) sleepAtEnd()
    }

    override fun onPlayerError(error: PlaybackException) {
      player?.currentMediaItem?.let { tell?.invoke("onBroken", mapOf("key" to it.mediaId)) }
    }
  }

  fun open(context: Context, files: List<SoundFile>, at: Int, seconds: Double) {
    val player = this.player ?: start(context.applicationContext)
    player.setMediaItems(files.map(::itemOf), at, (seconds * 1000).toLong())
    player.prepare()
    player.play()
  }

  /** Android allows a new service only while the app is in front, which it is for the first file. */
  private fun start(context: Context): ExoPlayer {
    val made = make(context)
    player = made
    context.startService(Intent(context, ListenService::class.java))
    return made
  }

  /** The one that plays is not disturbed by a new order of the others. */
  fun arrange(files: List<SoundFile>) {
    val player = this.player ?: return
    val at = files.indexOfFirst { it.key == player.currentMediaItem?.mediaId }
    if (at == -1) return
    player.removeMediaItems(player.currentMediaItemIndex + 1, player.mediaItemCount)
    player.removeMediaItems(0, player.currentMediaItemIndex)
    player.addMediaItems(files.drop(at + 1).map(::itemOf))
    player.addMediaItems(0, files.take(at).map(::itemOf))
  }

  fun show(at: Int) {
    val player = this.player ?: return
    if (at >= player.mediaItemCount) return
    player.seekToDefaultPosition(at)
    player.play()
  }

  fun play() {
    val player = this.player ?: return
    if (player.playbackState == Player.STATE_ENDED) player.seekToDefaultPosition(player.currentMediaItemIndex)
    if (player.playbackState == Player.STATE_IDLE) player.prepare()
    player.play()
  }

  /** The picture on the lock screen, for a file that has none in it. */
  fun setPicture(key: String, picture: ByteArray) {
    val player = this.player ?: return
    val item = player.currentMediaItem ?: return
    if (item.mediaId != key) return
    val about = item.mediaMetadata.buildUpon()
      .setArtworkData(picture, MediaMetadata.PICTURE_TYPE_FRONT_COVER)
      .build()
    player.replaceMediaItem(player.currentMediaItemIndex, item.buildUpon().setMediaMetadata(about).build())
  }

  fun setSleep(minutes: Double?, atEnd: Boolean) {
    main.removeCallbacks(fallAsleep)
    player?.pauseAtEndOfMediaItems = atEnd
    if (minutes != null) main.postDelayed(fallAsleep, (minutes * 60_000).toLong())
  }

  /** False when it had ended already. A service that ends late must not take a newer player with it. */
  fun end(player: Player?): Boolean {
    if (player == null || player !== this.player) return false
    this.player = null
    isHeard = false
    main.removeCallbacks(fallAsleep)
    main.removeCallbacks(tellAgain)
    player.removeListener(listener)
    player.release()
    return true
  }

  private fun make(context: Context): ExoPlayer {
    // Without it, some MP3 and AAC files play only from the beginning.
    val files = DefaultExtractorsFactory().setConstantBitrateSeekingEnabled(true)
    val sound = AudioAttributes.Builder()
      .setUsage(C.USAGE_MEDIA)
      .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
      .build()
    return ExoPlayer.Builder(context)
      .setMediaSourceFactory(DefaultMediaSourceFactory(context, files))
      // Pauses for a call and for other apps, and is quieter during a notification.
      .setAudioAttributes(sound, true)
      // Headphones that are pulled out.
      .setHandleAudioBecomingNoisy(true)
      .setWakeMode(C.WAKE_MODE_LOCAL)
      .setSeekBackIncrementMs(STEP_MS)
      .setSeekForwardIncrementMs(STEP_MS)
      .build()
      .apply {
        // The picture of a video costs battery, and nobody sees it.
        trackSelectionParameters = trackSelectionParameters.buildUpon()
          .setTrackTypeDisabled(C.TRACK_TYPE_VIDEO, true)
          .build()
        addListener(listener)
      }
  }

  private fun itemOf(file: SoundFile) = MediaItem.Builder()
    .setMediaId(file.key)
    .setUri(Uri.parse(file.address))
    .setMediaMetadata(MediaMetadata.Builder().setTitle(file.title).build())
    .build()

  private fun sleepAtEnd() {
    player?.pauseAtEndOfMediaItems = false
    news(isAsleep = true)
  }

  private fun news(isAsleep: Boolean = false) {
    val player = this.player ?: return
    val item = player.currentMediaItem ?: return
    val hasEnded = player.playbackState == Player.STATE_ENDED
    if (hasEnded && player.pauseAtEndOfMediaItems) return sleepAtEnd()
    val isPaused = hasEnded || !player.playWhenReady ||
      player.playbackSuppressionReason != Player.PLAYBACK_SUPPRESSION_REASON_NONE
    isHeard = !isPaused
    val all = player.duration.takeIf { it != C.TIME_UNSET } ?: 0L
    tell?.invoke(
      "onSound",
      mapOf(
        "key" to item.mediaId,
        "seconds" to player.currentPosition / 1000.0,
        "all" to all / 1000.0,
        "isPaused" to isPaused,
        "isAsleep" to isAsleep,
      ),
    )
    main.removeCallbacks(tellAgain)
    if (!isPaused) main.postDelayed(tellAgain, if (isInFront) TELL_IN_FRONT_MS else TELL_BEHIND_MS)
  }
}
