package app.grabmux.engine

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Rect
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.animation.Interpolator
import android.view.animation.LinearInterpolator
import android.view.animation.PathInterpolator
import android.widget.EditText
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.children
import com.facebook.react.uimanager.events.NativeGestureUtil
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlin.math.abs
import kotlin.math.max

/**
 * Pages on top of each other. A finger pulls the upper one away to the side to which one goes back, and the page
 * below is seen behind it. Otherwise only the upper one is there for eyes, fingers, keys and screen readers. The
 * others stay as they were left.
 */
class SwipeAway(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var isOn = false
  /** How long the page glides after the finger let go. */
  var glideMs = 0
  /** The part of the width after which letting go counts. */
  var far = 1f
  /** So many dp in a second count too, however short the way was. */
  var fast = Float.MAX_VALUE
  private var curve: Interpolator = LinearInterpolator()
  private val onAway by EventDispatcher()

  private val slop = ViewConfiguration.get(context).scaledTouchSlop
  private val density = resources.displayMetrics.density
  private var speeds: VelocityTracker? = null
  private var finger = MotionEvent.INVALID_POINTER_ID
  private var startX = 0f
  private var startY = 0f
  /** So far the finger had gone when it became clear that it pulls. */
  private var before = 0f
  private var isDecided = true
  private var isPulling = false
  /** The page that is not at its place, also while it glides, and until the app has taken it away. */
  private var pulled: View? = null

  /** React Native shows a page again when its size changes, for example when the phone is turned. */
  private val coverAgain = OnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> post { cover() } }

  fun setCurve(points: List<Float>) {
    curve = PathInterpolator(points[0], points[1], points[2], points[3])
  }

  /**
   * React Native gives each view its size and place, and those in it may have theirs before this one. An ExpoView would
   * then put them side by side. The upper page was out of sight after Android had made the window again.
   */
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) =
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  override fun onViewAdded(child: View) {
    super.onViewAdded(child)
    child.addOnLayoutChangeListener(coverAgain)
    if (upper() !== pulled) putBack()
    cover()
  }

  override fun onViewRemoved(child: View) {
    super.onViewRemoved(child)
    child.removeOnLayoutChangeListener(coverAgain)
    if (child === pulled) putBack()
    cover()
  }

  override fun onInterceptTouchEvent(event: MotionEvent): Boolean {
    follow(event)
    return isPulling
  }

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    follow(event)
    return isOn
  }

  private fun follow(event: MotionEvent) {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> begin(event)
      MotionEvent.ACTION_MOVE -> move(event)
      // Two fingers mean something else.
      MotionEvent.ACTION_POINTER_DOWN -> isDecided = true
      MotionEvent.ACTION_POINTER_UP -> if (event.getPointerId(event.actionIndex) == finger) letGo(event, true)
      MotionEvent.ACTION_UP -> letGo(event, true)
      // Android took the finger for itself, for example for its own back gesture.
      MotionEvent.ACTION_CANCEL -> letGo(event, false)
    }
  }

  private fun begin(event: MotionEvent) {
    speeds?.recycle()
    speeds = VelocityTracker.obtain().also { it.addMovement(event) }
    finger = event.getPointerId(0)
    startX = event.x
    startY = event.y
    isDecided = !isOn || childCount < 2 || pulled != null || isAtEdge(event)
  }

  private fun move(event: MotionEvent) {
    val index = event.findPointerIndex(finger)
    if (index < 0) return
    speeds?.addMovement(event)
    val ahead = (event.getX(index) - startX) * side()
    if (!isDecided) decide(event, ahead, abs(event.getY(index) - startY))
    if (isPulling) pulled?.translationX = side() * (ahead - before).coerceIn(0f, width.toFloat())
  }

  private fun decide(event: MotionEvent, ahead: Float, aside: Float) {
    if (max(abs(ahead), aside) <= slop) return
    isDecided = true
    // The other way pulls nothing, but it is no press on what lies under the finger either.
    if (-ahead > aside && !isHeld()) NativeGestureUtil.notifyNativeGestureStarted(this, event)
    if (ahead <= aside || isHeld()) return
    isPulling = true
    before = ahead
    pulled = upper()
    cover()
    // A button under the finger is not pressed any more.
    NativeGestureUtil.notifyNativeGestureStarted(this, event)
    parent?.requestDisallowInterceptTouchEvent(true)
  }

  private fun letGo(event: MotionEvent, counts: Boolean) {
    isDecided = true
    if (!isPulling) return
    isPulling = false
    NativeGestureUtil.notifyNativeGestureEnded(this, event)
    val page = pulled ?: return
    val speed = speeds?.run {
      addMovement(event)
      computeCurrentVelocity(1000)
      getXVelocity(finger) * side() / density
    } ?: 0f
    val isFar = page.translationX * side() > width * far && speed > -fast
    val isAway = counts && (speed > fast || isFar)
    page.animate()
      .translationX(if (isAway) side() * width else 0f)
      .setDuration(glideMs.toLong())
      .setInterpolator(curve)
      .withEndAction { if (isAway) onAway(emptyMap()) else putBack() }
  }

  /** The page is at its place, or not one of these any more. */
  private fun putBack() {
    isPulling = false
    isDecided = true
    pulled?.run {
      pulled = null
      animate().cancel()
      translationX = 0f
    }
    cover()
  }

  private fun cover() {
    val last = childCount - 1
    children.forEachIndexed { index, page ->
      val isSeen = index == last || (pulled != null && index == last - 1)
      val wanted = if (isSeen) VISIBLE else INVISIBLE
      if (page.visibility != wanted) page.visibility = wanted
    }
  }

  private fun upper(): View? = getChildAt(childCount - 1)

  private fun side() = if (layoutDirection == LAYOUT_DIRECTION_RTL) -1f else 1f

  /** There Android waits for its own back gesture. */
  private fun isAtEdge(event: MotionEvent): Boolean {
    val edges = ViewCompat.getRootWindowInsets(this)?.getInsets(WindowInsetsCompat.Type.systemGestures()) ?: return false
    val x = placeInWindow()[0] + event.x
    return x < edges.left || x > rootView.width - edges.right
  }

  /** Whether something under the finger moves to the side by itself, or has words that were marked. */
  private fun isHeld(): Boolean {
    val (left, top) = placeInWindow()
    val area = Rect()
    fun isHeldBy(view: View): Boolean {
      val isThere = view.visibility == VISIBLE && view.getGlobalVisibleRect(area)
      if (!isThere || !area.contains(left + startX.toInt(), top + startY.toInt())) return false
      if (view is TextView && view.hasSelection()) return true
      // A plain text can be a little wider than its place, and does not move for it.
      val canMove = view !is TextView || view is EditText
      if (canMove && (view.canScrollHorizontally(1) || view.canScrollHorizontally(-1))) return true
      return view is ViewGroup && view.children.any(::isHeldBy)
    }
    return upper()?.let(::isHeldBy) == true
  }

  private fun placeInWindow() = IntArray(2).also(::getLocationInWindow)
}
