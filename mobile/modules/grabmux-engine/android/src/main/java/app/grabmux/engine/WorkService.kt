package app.grabmux.engine

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** What the notification of the work says. */
class WorkFacts : Record {
  @Field var title: String = ""
  @Field var text: String = ""
  /** Null when nobody knows how far it is. */
  @Field var percent: Double? = null
  /** Only then is there a line. Otherwise Grabmux waits for something. */
  @Field var isMoving: Boolean = true
  /** The words of its buttons, or null without them. */
  @Field var pause: String? = null
  @Field var cancel: String? = null
  /** For the status bar, or null when it does not belong there. */
  @Field var sign: String? = null
}

/**
 * Keeps downloads going while another app is in front or the screen is off. Android asks for a
 * notification as long as such work goes on, and it shows the progress.
 */
class WorkService : Service() {
  private var awake: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    intent?.action?.let { press ->
      when (press) {
        PAUSE -> onPause?.invoke()
        CANCEL -> onCancel?.invoke()
        PUT_AWAY -> synchronized(Companion) { putAway = newest.title }
      }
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
    private const val PAUSE = "app.grabmux.PAUSE"
    private const val PUT_AWAY = "app.grabmux.PUT_AWAY"
    private const val CHANNEL = "work"
    const val NOTICE = 1
    private const val LONGEST_MS = 12 * 60 * 60 * 1000L

    /**
     * What the notification has to say. Android starts the service a moment after it was asked to,
     * and an update in between must not be replaced by the older words.
     */
    private var newest = WorkFacts()

    /** Of the video that is being saved. */
    private var picture: Bitmap? = null

    /** The title of what the user has swiped away. It does not come back until something else is said. */
    private var putAway: String? = null

    /** Whether there is work that has to go on behind other apps. */
    var isWanted = false
      private set

    /** How often Android was asked for this service and has not begun with it yet. */
    private var asked = 0

    /** The transfer job does the same without a limit of hours, once Android has begun it. */
    private val isNeeded get() = isWanted && !TransferJob.isRunning

    var onCancel: (() -> Unit)? = null
    var onPause: (() -> Unit)? = null
    var onTimeOver: (() -> Unit)? = null

    fun start(context: Context, facts: WorkFacts) {
      synchronized(this) {
        newest = facts
        putAway = null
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

    fun update(context: Context, facts: WorkFacts) = synchronized(this) {
      newest = facts
      show(context)
    }

    /** It is seen with the next words. */
    fun showPicture(base64: String?) {
      val new = Notices.pictureOf(base64)
      synchronized(this) { picture = new }
    }

    private fun show(context: Context) {
      if (newest.title == putAway) return
      putAway = null
      context.getSystemService(NotificationManager::class.java).notify(NOTICE, notification(context))
    }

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

    private fun createNotification(context: Context, facts: WorkFacts): Notification {
      context.getSystemService(NotificationManager::class.java).createNotificationChannel(
        // Quiet: it changes twice a second.
        NotificationChannel(CHANNEL, "Downloads in progress", NotificationManager.IMPORTANCE_LOW),
      )
      val builder = Notices.begin(context, CHANNEL, "download")
        .setContentTitle(facts.title)
        .setContentText(facts.text)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setShowWhen(false)
        .setDeleteIntent(press(context, PUT_AWAY))
      facts.sign?.let { StatusBar.ask(builder, it) }
      picture?.let(builder::setLargeIcon)
      if (facts.isMoving) addLine(builder, facts.percent)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
      }
      for ((word, action) in listOf(facts.pause to PAUSE, facts.cancel to CANCEL)) {
        if (word != null) builder.addAction(Notices.button(context, word, press(context, action)))
      }
      return builder.build()
    }

    /** Android 16 has a style of its own for something that goes on. */
    private fun addLine(builder: Notification.Builder, percent: Double?) {
      val done = percent?.toInt() ?: 0
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.BAKLAVA) {
        builder.setProgress(100, done, percent == null)
        return
      }
      builder.setStyle(
        Notification.ProgressStyle()
          .addProgressSegment(Notification.ProgressStyle.Segment(100).setColor(Notices.COLOUR))
          .setProgress(done)
          .setProgressIndeterminate(percent == null),
      )
    }

    private fun press(context: Context, action: String) = PendingIntent.getService(
      context,
      0,
      Intent(context, WorkService::class.java).setAction(action),
      PendingIntent.FLAG_IMMUTABLE,
    )
  }
}
