package app.grabmux.button

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent

/** Runs only while the user has turned it on in Android's settings. */
class ButtonService : AccessibilityService() {
  override fun onServiceConnected() {
    now = this
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent) = Unit

  override fun onInterrupt() = Unit

  override fun onUnbind(intent: Intent?): Boolean {
    now = null
    return super.onUnbind(intent)
  }

  internal companion object {
    private var now: ButtonService? = null

    /** Gives the access back to Android. Turning it on again is then up to the user. */
    fun turnOff() {
      now?.disableSelf()
    }
  }
}
