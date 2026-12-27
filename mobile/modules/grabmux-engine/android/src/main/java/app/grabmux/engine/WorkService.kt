package app.grabmux.engine

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.os.Bundle
import android.os.IBinder
import android.os.PowerManager

/**
 * Keeps downloads going while another app is in front or the screen is off. Android asks for a
 * notification as long as such work goes on, and it shows the progress.
 */
class WorkService : Service() {
  private var awake: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == CANCEL) {
      onCancel?.invoke()
      return START_NOT_STICKY
    }
    synchronized(Companion) {
      asked = maxOf(0, asked - 1)
      try {
        startForeground(
          NOTICE,
          createNotification(this, newest),
          ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC,
        )
      } catch (_: IllegalStateException) {
        // The hours of this day are used up already. It can happen when an alarm starts the work.
        if (!TransferJob.isComing(this)) giveUp()
        stopSelf()
        return START_NOT_STICKY
      }
      // The work was over before Android began with this.
      if (asked == 0 && !isNeeded) {
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        return START_NOT_STICKY
      }
    }
    if (awake == null) {
      awake = getSystemService(PowerManager::class.java)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "grabmux:download")
        .apply {
          setReferenceCounted(false)
          acquire(LONGEST_MS)
        }
    }
    // Without the app itself there is nothing that could go on with the work.
    return START_NOT_STICKY
  }

  /** Android 15 and newer end such work after six hours in a day. */
  override fun onTimeout(startId: Int, fgsType: Int) {
    TransferJob.end(this)
    giveUp()
    stopSelf()
  }

  override fun onDestroy() {
    awake?.release()
    awake = null
    super.onDestroy()
  }

  internal companion object {
    private const val CANCEL = "app.grabmux.CANCEL"
    private const val CHANNEL = "work"
    const val NOTICE = 1
    private const val LONGEST_MS = 12 * 60 * 60 * 1000L

    /**
     * What the notification has to say. Android starts the service a moment after it was asked to,
     * and an update in between must not be replaced by the older words.
     */
    private var newest: Bundle = Bundle.EMPTY

    /** Whether there is work that has to go on behind other apps. */
    var isWanted = false
      private set

    /** How often Android was asked for this service and has not begun with it yet. */
    private var asked = 0

    /** The transfer job does the same without a limit of hours, once Android has begun it. */
    private val isNeeded get() = isWanted && !TransferJob.isRunning

    var onCancel: (() -> Unit)? = null
    var onTimeOver: (() -> Unit)? = null

    fun start(context: Context, title: String, text: String, percent: Double?, cancel: String?) {
      synchronized(this) {
        newest = extras(title, text, percent, cancel)
        isWanted = true
        if (TransferJob.isRunning) return show(context)
      }
      val refusal = try {
        begin(context)
        null
      } catch (error: IllegalStateException) {
        error
      }
      if (TransferJob.offer(context) || refusal == null) return
      synchronized(this) { isWanted = false }
      throw refusal
    }

    private fun giveUp() {
      synchronized(this) { isWanted = false }
      onTimeOver?.invoke()
    }

    /** Throws when Android does not let the app begin this now. */
    fun begin(context: Context) {
      synchronized(this) {
        asked++
        try {
          context.startForegroundService(Intent(context, WorkService::class.java))
        } catch (error: IllegalStateException) {
          asked--
          throw error
        }
      }
    }

    fun update(context: Context, title: String, text: String, percent: Double?, cancel: String?) =
      synchronized(this) {
        newest = extras(title, text, percent, cancel)
        show(context)
      }

    private fun show(context: Context) =
      context.getSystemService(NotificationManager::class.java).notify(NOTICE, notification(context))

    fun notification(context: Context) = createNotification(context, newest)

    fun stop(context: Context) {
      synchronized(this) { isWanted = false }
      TransferJob.end(context)
      end(context)
    }

    /**
     * Android closes an app that stops such a service before it has begun. Then onStartCommand ends it,
     * which comes a moment later.
     */
    fun end(context: Context) {
      synchronized(this) {
        if (asked == 0) context.stopService(Intent(context, WorkService::class.java))
      }
    }

    private fun extras(title: String, text: String, percent: Double?, cancel: String?) = Bundle().apply {
      putString("title", title)
      putString("text", text)
      putInt("percent", percent?.toInt() ?: -1)
      putString("cancel", cancel)
    }

    private fun createNotification(context: Context, values: Bundle): Notification {
      context.getSystemService(NotificationManager::class.java).createNotificationChannel(
        // Quiet: it changes twice a second.
        NotificationChannel(CHANNEL, "Downloads in progress", NotificationManager.IMPORTANCE_LOW),
      )
      val percent = values.getInt("percent", -1)
      val builder = Notification.Builder(context, CHANNEL)
        .setSmallIcon(R.drawable.grabmux_notice)
        .setContentTitle(values.getString("title"))
        .setContentText(values.getString("text"))
        .setContentIntent(Notices.openApp(context, "download"))
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setShowWhen(false)
        .setProgress(100, maxOf(percent, 0), percent < 0)
      if (android.os.Build.VERSION.SDK_INT >= 31) {
        builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
      }
      values.getString("cancel")?.let { label ->
        val cancel = PendingIntent.getService(
          context,
          0,
          Intent(context, WorkService::class.java).setAction(CANCEL),
          PendingIntent.FLAG_IMMUTABLE,
        )
        builder.addAction(
          Notification.Action.Builder(Icon.createWithResource(context, R.drawable.grabmux_notice), label, cancel).build(),
        )
      }
      return builder.build()
    }
  }
}
