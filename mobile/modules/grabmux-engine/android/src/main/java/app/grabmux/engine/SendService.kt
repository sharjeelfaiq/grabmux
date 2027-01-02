package app.grabmux.engine

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager

/**
 * Keeps sending going while another app is in front or the screen is off. WorkService has only six hours in a day for
 * downloads, and TransferJob waits for a network, which the one of two phones is not for Android. Android 12 and newer begin
 * this only while the app can be seen, so it runs without a gap from the first paired device to the end.
 */
class SendService : Service() {
  private var awake: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == STOP) {
      onStop?.invoke() ?: stopSelf()
      return START_NOT_STICKY
    }
    synchronized(Companion) {
      asked = maxOf(0, asked - 1)
      try {
        startForeground(NOTICE, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
      } catch (_: IllegalStateException) {
        // The app was put away in the same moment.
        isWanted = false
        onRefusal?.invoke()
        stopSelf()
        return START_NOT_STICKY
      }
      // Sending was over before Android began with this.
      if (asked == 0 && !isWanted) {
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        return START_NOT_STICKY
      }
    }
    if (awake == null) {
      awake = getSystemService(PowerManager::class.java)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "grabmux:sending")
        .apply {
          setReferenceCounted(false)
          acquire(LONGEST_MS)
        }
    }
    // Without the app itself there is nothing that could go on with it.
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    awake?.release()
    awake = null
    super.onDestroy()
  }

  private fun notification(): Notification {
    getSystemService(NotificationManager::class.java).createNotificationChannel(
      NotificationChannel(CHANNEL, "Sending between devices", NotificationManager.IMPORTANCE_LOW),
    )
    val stop = PendingIntent.getService(
      this,
      0,
      Intent(this, SendService::class.java).setAction(STOP),
      PendingIntent.FLAG_IMMUTABLE,
    )
    val builder = Notices.begin(this, CHANNEL, null)
      .setContentTitle("Connected with another device")
      .setContentText("Sending goes on behind other apps and with a dark screen.")
      .setOngoing(true)
      .setShowWhen(false)
      .addAction(Notices.button(this, "Stop", stop))
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
    }
    return builder.build()
  }

  internal companion object {
    private const val STOP = "app.grabmux.STOP_SENDING"
    private const val CHANNEL = "sending"
    /** Beside the one of ListenService. */
    private const val NOTICE = 1_000_001
    private const val LONGEST_MS = 12 * 60 * 60 * 1000L

    private var isWanted = false

    /** How often Android was asked for this service and has not begun with it yet. */
    private var asked = 0

    var onStop: (() -> Unit)? = null
    /** Android has accepted it and then not let it begin. */
    var onRefusal: (() -> Unit)? = null

    /** Throws when Android does not let the app begin this now. */
    fun start(context: Context) {
      synchronized(this) {
        asked++
        isWanted = true
        try {
          context.startForegroundService(Intent(context, SendService::class.java))
        } catch (error: IllegalStateException) {
          asked--
          isWanted = false
          throw error
        }
      }
    }

    /**
     * Android closes an app that stops such a service before it has begun. Then onStartCommand ends it, which comes a moment
     * later.
     */
    fun stop(context: Context) {
      synchronized(this) {
        isWanted = false
        if (asked == 0) context.stopService(Intent(context, SendService::class.java))
      }
    }
  }
}
