package app.grabmux.engine

import android.content.Intent
import androidx.annotation.OptIn
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.CommandButton
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

/**
 * Keeps the sound going while another app is in front or the screen is off. Its notification and the lock
 * screen have the buttons, and those of headphones work too.
 */
@OptIn(UnstableApi::class)
class ListenService : MediaSessionService() {
  private var session: MediaSession? = null
  private var player: Player? = null

  override fun onCreate() {
    super.onCreate()
    // Without the app itself there is nothing to play.
    val player = Listening.player ?: return stopSelf()
    this.player = player
    val notices = DefaultMediaNotificationProvider.Builder(this)
      .setNotificationId(NOTICE)
      .setChannelId("listening")
      .setChannelName(R.string.grabmux_listening)
      .build()
    notices.setSmallIcon(R.drawable.grabmux_notice)
    setMediaNotificationProvider(notices)
    val made = MediaSession.Builder(this, player)
      .setSessionActivity(Notices.openApp(this, null))
      .setMediaButtonPreferences(
        listOf(
          button(CommandButton.ICON_SKIP_BACK_15, Player.COMMAND_SEEK_BACK, "Back 15 seconds"),
          button(CommandButton.ICON_SKIP_FORWARD_15, Player.COMMAND_SEEK_FORWARD, "Forward 15 seconds"),
        ),
      )
      .build()
    session = made
    addSession(made)
  }

  private fun button(icon: Int, command: Int, name: String) =
    CommandButton.Builder(icon).setPlayerCommand(command).setDisplayName(name).build()

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    super.onStartCommand(intent, flags, startId)
    return START_NOT_STICKY
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

  override fun onDestroy() {
    // Android ends it some time after a pause.
    if (Listening.end(player)) Listening.tell?.invoke("onEnd", emptyMap())
    session?.release()
    session = null
    super.onDestroy()
  }

  private companion object {
    /** Those of Notices begin at 3, and 1 and 2 belong to the work and to what Grabmux waits for. */
    const val NOTICE = 1_000_000
  }
}
