package app.grabmux.button

import android.accessibilityservice.AccessibilityService
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.res.Configuration
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Job
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Shows the button over the apps that the user picked, and runs only while the user has turned it on in Android's settings.
 * Of what Android tells, it reads only which app is in front. What is on the screen is looked at after a tap.
 */
class ButtonService : AccessibilityService() {
  private val work = MainScope()
  private val wishes by lazy { Wishes(this) }
  private var icon: FloatingIcon? = null
  /** The app under the button. */
  private var app: OtherApp? = null
  private var run: Job? = null
  private var look: Job? = null
  private val screen = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) =
      if (intent.action == Intent.ACTION_SCREEN_OFF) show(null) else lookInFront()
  }

  override fun onServiceConnected() {
    now = this
    icon = FloatingIcon(this, wishes, ::tap)
    ContextCompat.registerReceiver(
      this, screen, IntentFilter(Intent.ACTION_SCREEN_OFF).apply { addAction(Intent.ACTION_USER_PRESENT) },
      ContextCompat.RECEIVER_NOT_EXPORTED,
    )
    // Android can start it again while such an app is open.
    lookInFront()
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent) {
    // The name in the event is no help: the button itself is a window too, and one of Grabmux.
    val isNew = event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
    if (isNew || event.windowChanges and AccessibilityEvent.WINDOWS_CHANGE_FOCUSED != 0) lookInFront()
  }

  /** Android knows a new window, and that the phone is open, only a moment later. */
  private fun lookInFront() {
    look?.cancel()
    look = work.launch {
      repeat(10) {
        val front = front()
        if (front != null && !isLocked) return@launch cameToFront(front)
        delay(200)
      }
    }
  }

  private fun front(): String? = windows.firstOrNull { it.isFocused }?.root?.packageName?.toString()

  private val isLocked: Boolean get() = getSystemService(KeyguardManager::class.java).isKeyguardLocked

  private fun cameToFront(name: String) {
    // The keyboard and the bars of Android lie over an app that stays open. So does the window that reads what was copied.
    if (name == BARS || name == keyboard() || (name == packageName && run?.isActive == true)) return
    show(Apps.of(name)?.takeIf { name in wishes.picked })
  }

  private fun show(next: OtherApp?) {
    app = next
    if (next == null || isLocked) icon?.hide() else icon?.show(next)
  }

  /** Two taps in a row are one. */
  private fun tap() {
    val here = app ?: return
    if (run?.isActive == true) return
    run = work.launch {
      icon?.isBusy = true
      try {
        val link = if (here.hasLinks) linkOf(here) else null
        if (here.hasLinks && link == null) icon?.say(getString(R.string.grabmux_button_no_link))
        else {
          if (link == null) openStatuses() else openPanel(link)
          untilItIsLeft(here)
        }
      } finally {
        icon?.isBusy = false
        // Its own panel is in front now, or still the same app.
        lookInFront()
      }
    }
  }

  /** Android opens Grabmux a moment later. Until then the button is still there, and a second tap would do it all again. */
  private suspend fun untilItIsLeft(here: OtherApp) {
    repeat(30) {
      if (front().let { it != null && it != here.id }) return
      delay(100)
    }
  }

  private suspend fun linkOf(here: OtherApp): String? {
    val tappedAt = System.currentTimeMillis()
    if (!Screen(this, here).copyLink()) return null
    return CopiedLink(this).since(tappedAt)?.let(here::linkIn)
  }

  /** The same way as from the share menu, so that the same panel opens with the same checks. */
  private fun openPanel(link: String) = startActivity(
    Intent(Intent.ACTION_SEND).setClassName(this, SHARE)
      .setType("text/plain")
      .putExtra(Intent.EXTRA_TEXT, link)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
  )

  /** A status has no link. The way is that of the line behind the icon of the app. */
  private fun openStatuses() = startActivity(
    Intent(Intent.ACTION_VIEW).setClassName(this, SHORTCUT)
      .putExtra("app.grabmux.SHORTCUT", "statuses")
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK),
  )

  private fun keyboard(): String? =
    Settings.Secure.getString(contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD)?.substringBefore('/')

  override fun onConfigurationChanged(change: Configuration) {
    super.onConfigurationChanged(change)
    icon?.follow()
  }

  override fun onInterrupt() = Unit

  /** The user or Android has taken the access away. */
  override fun onUnbind(intent: Intent?): Boolean {
    if (now === this) now = null
    work.cancel()
    icon?.end()
    icon = null
    runCatching { unregisterReceiver(screen) }
    return super.onUnbind(intent)
  }

  internal companion object {
    private const val BARS = "com.android.systemui"
    // By their names, so that this module can be taken out without a change in the other one. A test compares them.
    private const val SHARE = "app.grabmux.engine.ShareEntry"
    private const val SHORTCUT = "app.grabmux.engine.ShortcutActivity"
    private var now: ButtonService? = null

    /** Gives the access back to Android. Turning it on again is then up to the user. False if it does not run. */
    fun turnOff(): Boolean {
      val service = now ?: return false
      service.disableSelf()
      return true
    }
  }
}
