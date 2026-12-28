package app.grabmux.engine

import android.app.Activity
import android.app.TimePickerDialog
import android.content.Context
import android.text.format.DateFormat
import expo.modules.kotlin.Promise
import java.util.Locale

/** The time of the day, as this phone writes it and as Android asks for it. */
internal object Clock {
  private var isOpen = false

  fun has24Hours(context: Context): Boolean = DateFormat.is24HourFormat(context)

  /** Begins with this time, like "02:30", and answers in the same way. Null when the user goes back without choosing. */
  fun ask(activity: Activity, name: String, time: String, promise: Promise) {
    // Two quick touches would otherwise open two of them.
    if (isOpen) return promise.resolve(null)
    val (hour, minute) = time.split(":").map(String::toInt)
    var chosen: String? = null
    val dialog = TimePickerDialog(activity, R.style.GrabmuxClock, { _, newHour, newMinute ->
      // Always in the digits of the app, whatever the language of the phone is.
      chosen = String.format(Locale.ROOT, "%02d:%02d", newHour, newMinute)
    }, hour, minute, has24Hours(activity))
    // Only a screen reader says it.
    dialog.window?.setTitle(name)
    dialog.setOnDismissListener {
      isOpen = false
      promise.resolve(chosen)
    }
    dialog.show()
    isOpen = true
  }
}
