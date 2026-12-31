package app.grabmux.button

import android.accessibilityservice.AccessibilityService
import android.graphics.Rect
import android.view.accessibility.AccessibilityNodeInfo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/**
 * Presses Share and Copy link in the open app, after a tap on the button and never by itself. It looks only at windows of that
 * app, and forgets what it saw at once.
 */
internal class Screen(private val service: AccessibilityService, private val app: OtherApp) {
  /** Whether something was copied. If not, nothing more is pressed, and what is open stays open for the user. */
  suspend fun copyLink(): Boolean {
    // The user may have pressed Share already.
    val copy = find(::copyButton) ?: run {
      val share = find(::shareButton) ?: return false
      if (!press(share)) return false
      waitForCopy() ?: return false
    }
    return press(copy)
  }

  private suspend fun waitForCopy(): AccessibilityNodeInfo? {
    repeat(TRIES) { attempt ->
      delay(EVERY_MS)
      find(::copyButton)?.let { return it }
      // Some apps have it further along in a row.
      if (attempt == TRIES / 2) find(::rowThatMoves)?.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)
    }
    return null
  }

  private suspend fun find(what: (List<AccessibilityNodeInfo>) -> AccessibilityNodeInfo?): AccessibilityNodeInfo? =
    withContext(Dispatchers.Default) { what(seen()) }

  /** Everything of the app that can be seen, with the front window first. */
  private fun seen(): List<AccessibilityNodeInfo> {
    val open = ArrayDeque<AccessibilityNodeInfo>()
    service.windows.mapNotNull { it.root }.filterTo(open) { it.packageName == app.id }
    val found = mutableListOf<AccessibilityNodeInfo>()
    while (open.isNotEmpty() && found.size < MOST) {
      val node = open.removeFirst()
      if (!node.isVisibleToUser) continue
      found += node
      for (i in 0 until node.childCount) node.getChild(i)?.let(open::add)
    }
    return found
  }

  private fun copyButton(nodes: List<AccessibilityNodeInfo>) = nodes.find { node -> labels(node).any(Words::isCopy) }

  private fun shareButton(nodes: List<AccessibilityNodeInfo>): AccessibilityNodeInfo? {
    val ids = app.shareIds.map { "${app.id}:id/$it" }
    nearest(nodes.filter { it.viewIdResourceName in ids })?.let { return it }
    // Where somebody is writing, a button Share can post what they wrote.
    if (nodes.any { it.isEditable }) return null
    return nearest(nodes.filter { node -> labels(node).any { Words.isShare(it, app.shareWords) } })
  }

  /** A page can show the ends of two videos. The one in the middle is meant. */
  private fun nearest(nodes: List<AccessibilityNodeInfo>): AccessibilityNodeInfo? {
    val middle = service.resources.displayMetrics.heightPixels / 2
    return nodes.minByOrNull { node ->
      val box = Rect().also(node::getBoundsInScreen)
      kotlin.math.abs(box.centerY() - middle)
    }
  }

  private fun rowThatMoves(nodes: List<AccessibilityNodeInfo>) = nodes.findLast { node ->
    val box = Rect().also(node::getBoundsInScreen)
    node.isScrollable && box.width() > box.height()
  }

  private fun labels(node: AccessibilityNodeInfo) = listOfNotNull(node.contentDescription, node.text).map { it.toString() }

  /** The words often stand inside the button. Anything further out could be the whole video. */
  private fun press(node: AccessibilityNodeInfo): Boolean {
    var button: AccessibilityNodeInfo? = node
    repeat(OUTWARDS) {
      if (button?.isClickable == true) return button?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true
      button = button?.parent
    }
    return false
  }

  private companion object {
    const val EVERY_MS = 100L
    const val TRIES = 20
    const val MOST = 3000
    const val OUTWARDS = 3
  }
}
