package app.grabmux.button

import android.accessibilityservice.AccessibilityService
import android.annotation.SuppressLint
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import android.widget.ImageView
import android.widget.TextView
import androidx.core.view.ViewCompat
import kotlin.math.hypot
import kotlin.math.roundToInt

/** The button itself. It needs no permission to stand over other apps, because it belongs to the access that the user gave. */
internal class FloatingIcon(
  private val service: AccessibilityService,
  private val wishes: Wishes,
  private val onTap: () -> Unit,
) {
  private val windows = service.getSystemService(WindowManager::class.java)
  private val icon = ImageView(service).apply {
    setImageResource(R.drawable.grabmux_button)
    setOnClickListener { onTap() }
    setOnTouchListener(Drag())
  }
  private val place = above(size, size, LayoutParams.FLAG_NOT_FOCUSABLE).apply {
    title = "Grabmux button"
    gravity = Gravity.TOP or Gravity.LEFT
  }
  private var isShown = false
  private var words: TextView? = null
  private val takeWords = Runnable { hideWords() }

  private val size: Int get() = pixels(48)

  /** Less strong while it works, so that nobody presses again. */
  var isBusy = false
    set(value) {
      field = value
      icon.alpha = if (value) 0.5f else 1f
    }

  init {
    addMove(R.string.grabmux_button_up) { (across, down) -> across to down - STEP }
    addMove(R.string.grabmux_button_down) { (across, down) -> across to down + STEP }
    addMove(R.string.grabmux_button_across) { (across, down) -> (if (across < 0.5f) 1f else 0f) to down }
  }

  fun show(app: OtherApp) {
    icon.contentDescription =
      service.getString(if (app.hasLinks) R.string.grabmux_button_save else R.string.grabmux_button_statuses)
    putInPlace()
    if (!isShown) windows.addView(icon, place)
    isShown = true
  }

  fun hide() {
    if (isShown) windows.removeViewImmediate(icon)
    isShown = false
  }

  /** The phone was turned. */
  fun follow() = putInPlace()

  /** One sentence at the bottom, for as long as somebody needs to read it. */
  fun say(text: String) {
    hideWords()
    val view = TextView(service).apply {
      this.text = text
      textSize = 16f
      setTextColor(Color.WHITE)
      setPadding(pixels(20), pixels(14), pixels(20), pixels(14))
      background = GradientDrawable().apply {
        setColor(Color.parseColor("#121512"))
        cornerRadius = pixels(20).toFloat()
      }
      accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
    }
    val room = service.resources.displayMetrics.widthPixels - pixels(32)
    val below = above(
      minOf(room, pixels(420)), LayoutParams.WRAP_CONTENT, LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_NOT_TOUCHABLE,
    ).apply {
      title = "Grabmux button says"
      gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
      y = pixels(96)
    }
    windows.addView(view, below)
    words = view
    view.postDelayed(takeWords, WORDS_MS)
  }

  fun end() {
    hide()
    hideWords()
  }

  private fun hideWords() {
    words?.let {
      it.removeCallbacks(takeWords)
      windows.removeViewImmediate(it)
    }
    words = null
  }

  /** From the place that was kept to one on the screen as it is now. */
  private fun putInPlace() {
    val (across, down) = wishes.place
    place.x = (across * roomAcross).roundToInt()
    place.y = (down * roomDown).roundToInt()
    if (isShown) windows.updateViewLayout(icon, place)
  }

  private fun keep(place: Pair<Float, Float>) {
    wishes.place = place.first.coerceIn(0f, 1f) to place.second.coerceIn(0f, 1f)
    putInPlace()
  }

  private val roomAcross: Int get() = (service.resources.displayMetrics.widthPixels - size).coerceAtLeast(1)
  private val roomDown: Int get() = (service.resources.displayMetrics.heightPixels - size).coerceAtLeast(1)

  /** With a screen reader nobody can drag it. */
  private fun addMove(name: Int, to: (Pair<Float, Float>) -> Pair<Float, Float>) {
    ViewCompat.addAccessibilityAction(icon, service.getString(name)) { _, _ ->
      keep(to(wishes.place))
      true
    }
  }

  private fun pixels(dp: Int) = (dp * service.resources.displayMetrics.density).roundToInt()

  private fun above(width: Int, height: Int, flags: Int) =
    LayoutParams(width, height, LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, flags, PixelFormat.TRANSLUCENT)

  /** A finger that moves takes the button along, and one that does not presses it. */
  private inner class Drag : View.OnTouchListener {
    private val slop = ViewConfiguration.get(service).scaledTouchSlop
    private var from = 0f to 0f
    private var start = 0 to 0
    private var isMoving = false

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouch(view: View, event: MotionEvent): Boolean {
      val (x, y) = event.rawX - from.first to event.rawY - from.second
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          from = event.rawX to event.rawY
          start = place.x to place.y
          isMoving = false
        }
        MotionEvent.ACTION_MOVE -> {
          if (hypot(x, y) > slop) isMoving = true
          if (isMoving) moveBy(x, y)
        }
        MotionEvent.ACTION_UP ->
          if (isMoving) keep(place.x.toFloat() / roomAcross to place.y.toFloat() / roomDown) else view.performClick()
        MotionEvent.ACTION_CANCEL -> putInPlace()
      }
      return true
    }

    private fun moveBy(x: Float, y: Float) {
      place.x = (start.first + x).roundToInt().coerceIn(0, roomAcross)
      place.y = (start.second + y).roundToInt().coerceIn(0, roomDown)
      windows.updateViewLayout(icon, place)
    }
  }

  private companion object {
    const val STEP = 0.15f
    const val WORDS_MS = 6000L
  }
}
