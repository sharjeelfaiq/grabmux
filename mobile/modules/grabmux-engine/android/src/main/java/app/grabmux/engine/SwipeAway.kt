package app.grabmux.engine

import android.annotation.SuppressLint
import android.content.Context
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.ViewTreeObserver
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.children
import com.facebook.react.uimanager.events.NativeGestureUtil
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlin.math.abs
import kotlin.math.max

/** So many dp at the top of a panel are there for pulling it. */
private const val LINE_DP = 24

/**
 * Two or more views on top of each other. A finger pulls the upper one away and shows the one below it.
 *
 * To the side it is a page. The pages below stay as they were left, and only the upper one is there for eyes, fingers,
 * keys and screen readers until it is pulled. Down it is a panel, which stands at the lower edge of the upper view. The
 * one below it is the darkness around the panel, which goes together with it.
 */
class SwipeAway(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var isOn = false
  var isDown = false
  /** A panel that comes up by itself, once. The spring does it, so a finger can stop it on its way. */
  var rises = false
  /** The upper view still becomes dark, so the one below it is seen too. */
  var isClear = false
    set(value) {
      field = value
      cover()
    }
  /** The part of its own size after which letting go counts. */
  var far = 1f
  /** So many dp in a second count too, however short the way was. */
  var fast = Float.MAX_VALUE
  /** Something else in the app moves along while the upper view is pulled. */
  var tellsPull = false
  /** Brings it to its end after the finger let go, and goes on as fast as the finger was. */
  val spring = Spring(::putAt)
  private val onAway by EventDispatcher()
  private val onPull by EventDispatcher()

  private val slop = ViewConfiguration.get(context).scaledTouchSlop
  private val density = resources.displayMetrics.density
  private var speeds: VelocityTracker? = null
  private var finger = MotionEvent.INVALID_POINTER_ID
  private var downAt = -1L
  private var startX = 0f
  private var startY = 0f
  /** So far the finger had gone when it became clear that it pulls. */
  private var before = 0f
  private var isDecided = true
  private var isPulling = false
  /** Whether the finger did more than touch it. */
  private var hasMoved = false
  /** Whether it glides away, and not to its place. */
  private var isLeaving = false
  /** Whether letting go would count now. */
  private var isPast = false
  /** What is not at its place, also while it glides, and until the app has taken it away. */
  private var pulled: View? = null

  /** React Native shows a page again when its size changes, for example when the phone is turned. */
  private val coverAgain = OnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> post { cover() } }

  /** Before the first picture, so that it is never seen at its place first. */
  private val beginRise = ViewTreeObserver.OnPreDrawListener {
    if (rises && (panel()?.height ?: 0) > 0) {
      rises = false
      pulled = upper()
      putAt(extent())
      glide(false, 0f)
    }
    true
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnPreDrawListener(beginRise)
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnPreDrawListener(beginRise)
    super.onDetachedFromWindow()
  }

  /** The app wants it back at its place, because it has not taken it away. */
  fun setRound(@Suppress("UNUSED_PARAMETER") round: Int) = putBack()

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
      MotionEvent.ACTION_POINTER_UP -> if (event.getPointerId(event.actionIndex) == finger) end(event)
      MotionEvent.ACTION_UP -> end(event)
      // Android took the finger for itself, for example for its own back gesture.
      MotionEvent.ACTION_CANCEL -> letGo(event, false)
    }
  }

  private fun begin(event: MotionEvent) {
    // Android can tell both functions about the same finger.
    if (event.downTime == downAt) return
    downAt = event.downTime
    speeds?.recycle()
    speeds = VelocityTracker.obtain().also { it.addMovement(event) }
    finger = event.getPointerId(0)
    startX = event.x
    startY = event.y
    hasMoved = false
    if (isOn && spring.isMoving && isOnPulled(event)) return grab(event)
    val canBegin = if (isDown) isOnPanel(event) else !isAtEdge(event)
    isDecided = !isOn || childCount < 2 || pulled != null || !canBegin
  }

  /** What still moves stops under the finger and goes along with it. */
  private fun grab(event: MotionEvent) {
    spring.stop()
    before = -way()
    hold(event)
  }

  private fun move(event: MotionEvent) {
    val index = event.findPointerIndex(finger)
    if (index < 0) return
    speeds?.addMovement(event)
    val right = (event.getX(index) - startX) * side()
    val down = event.getY(index) - startY
    val ahead = if (isDown) down else right
    if (max(abs(right), abs(down)) > slop) hasMoved = true
    if (!isDecided) decide(event, ahead, abs(if (isDown) right else down))
    if (isPulling) pullTo((ahead - before).coerceIn(0f, extent()))
  }

  private fun pullTo(way: Float) {
    val isFar = way > extent() * far
    if (isFar && !isPast) Feeling.pass(this)
    isPast = isFar
    putAt(way)
  }

  private fun putAt(way: Float) {
    val place = way.coerceIn(0f, extent())
    if (isDown) pulled?.translationY = place else pulled?.translationX = place * side()
    fade()
  }

  private fun way() = pulled?.run { if (isDown) translationY else translationX * side() } ?: 0f

  /** How far it goes until nothing of it is seen. */
  private fun extent() = max(if (isDown) (height - (panel()?.top ?: 0)).toFloat() else width.toFloat(), 1f)

  private fun fade() {
    val gone = way() / extent()
    if (isDown) getChildAt(0)?.alpha = 1 - gone
    if (tellsPull) onPull(mapOf("gone" to gone))
  }

  private fun decide(event: MotionEvent, ahead: Float, aside: Float) {
    if (max(abs(ahead), aside) <= slop) return
    isDecided = true
    // The other way pulls nothing, but it is no press on what lies under the finger either.
    if (!isDown && -ahead > aside && !isHeld()) NativeGestureUtil.notifyNativeGestureStarted(this, event)
    if (ahead <= aside || (!isOnLine() && isHeld())) return
    // A busy phone tells of the whole way at once. All of it counts, but for what belongs to a press.
    before = slop.toFloat()
    pulled = upper()
    cover()
    hold(event)
  }

  private fun hold(event: MotionEvent) {
    isPulling = true
    isPast = way() > extent() * far
    // A button under the finger is not pressed any more.
    NativeGestureUtil.notifyNativeGestureStarted(this, event)
    parent?.requestDisallowInterceptTouchEvent(true)
  }

  /** A busy phone can tell of the last part of the way only together with the end. */
  private fun end(event: MotionEvent) {
    move(event)
    letGo(event, true)
  }

  private fun letGo(event: MotionEvent, counts: Boolean) {
    isDecided = true
    if (!isPulling) return
    isPulling = false
    NativeGestureUtil.notifyNativeGestureEnded(this, event)
    val speed = speeds?.run {
      computeCurrentVelocity(1000)
      if (isDown) getYVelocity(finger) else getXVelocity(finger) * side()
    } ?: 0f
    val isFar = way() > extent() * far && speed > -fast * density
    // What was only touched goes on to where it went.
    glide(if (hasMoved) counts && (speed > fast * density || isFar) else isLeaving, speed)
  }

  private fun glide(isAway: Boolean, speed: Float) {
    isLeaving = isAway
    spring.start(way(), if (isAway) extent() else 0f, speed) { if (isAway) onAway(emptyMap()) else putBack() }
  }

  /** It is at its place, or not one of these any more. */
  private fun putBack() {
    isPulling = false
    isDecided = true
    spring.stop()
    pulled?.run {
      pulled = null
      translationX = 0f
      translationY = 0f
    }
    fade()
    cover()
  }

  private fun cover() {
    if (isDown) return
    val last = childCount - 1
    children.forEachIndexed { index, page ->
      val isSeen = index == last || ((isClear || pulled != null) && index == last - 1)
      val wanted = if (isSeen) VISIBLE else INVISIBLE
      if (page.visibility != wanted) page.visibility = wanted
    }
  }

  private fun upper(): View? = getChildAt(childCount - 1)

  /** Before anything that opens from it, like a question. */
  private fun panel(): View? = (upper() as? ViewGroup)?.getChildAt(0)

  private fun side() = if (layoutDirection == LAYOUT_DIRECTION_RTL) -1f else 1f

  /** There Android waits for its own back gesture. */
  private fun isAtEdge(event: MotionEvent): Boolean {
    val edges = ViewCompat.getRootWindowInsets(this)?.getInsets(WindowInsetsCompat.Type.systemGestures()) ?: return false
    val x = placeInWindow()[0] + event.x
    return x < edges.left || x > rootView.width - edges.right
  }

  private fun isOnPulled(event: MotionEvent): Boolean {
    if (isDown) return event.y >= (panel()?.top ?: 0) + way()
    return if (side() > 0) event.x >= way() else event.x < width - way()
  }

  private fun isOnPanel(event: MotionEvent) =
    panel()?.run { event.x >= left && event.x < right && event.y >= top } == true

  /** What is below it may be scrolled, and does not count there. */
  private fun isOnLine() = isDown && startY < (panel()?.top ?: 0) + LINE_DP * density

  private fun isHeld(): Boolean {
    val (left, top) = placeInWindow()
    return upper()?.holdsFinger(left + startX.toInt(), top + startY.toInt(), isDown) == true
  }

  private fun placeInWindow() = IntArray(2).also(::getLocationInWindow)
}
