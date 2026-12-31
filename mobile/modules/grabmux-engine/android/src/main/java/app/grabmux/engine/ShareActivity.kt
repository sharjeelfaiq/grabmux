package app.grabmux.engine

import android.app.Activity
import android.app.Application.ActivityLifecycleCallbacks
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.core.view.WindowCompat
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import java.lang.ref.WeakReference

/**
 * The panel for a shared link. It is see-through, so the app that shared the link stays in view. The same React Native as
 * for the whole app draws it, with the same backend and the same database. Other apps cannot open it: see ShareEntry.
 */
class ShareActivity : ReactActivity() {
  /** React Native follows this one. It follows one at a time, and ends the app when another one pauses. */
  private var isFollowed = false
  private var cover: ShareCover? = null
  /** Each start has a number of its own, so that a panel knows whether it is still the one that counts. */
  private val order = ++starts
  private var isInFront = false
  private var whenInFront: ((Boolean) -> Unit)? = null
  private var whenAppIsInFront: (() -> Unit)? = null

  private val others = object : ActivityLifecycleCallbacks {
    override fun onActivityResumed(activity: Activity) {
      if (activity !is ReactActivity || activity === this@ShareActivity) return
      // Android can bring the next one to the front before it pauses this one. React Native would then go on hanging its
      // panels on this one, which is closing, so nobody would see them.
      reactActivityDelegate.onPause()
      finish()
      tellOfApp()
    }
    override fun onActivityCreated(activity: Activity, state: Bundle?) = Unit
    override fun onActivityStarted(activity: Activity) = Unit
    override fun onActivityPaused(activity: Activity) = Unit
    override fun onActivityStopped(activity: Activity) = Unit
    override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) = Unit
    override fun onActivityDestroyed(activity: Activity) = Unit
  }

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    object : DefaultReactActivityDelegate(this, "share") {
      override fun getLaunchOptions() = Bundle().apply {
        putString("text", intent.getStringExtra(TEXT).orEmpty())
        putInt("order", order)
      }
      override fun onResume() {
        super.onResume()
        isFollowed = true
      }
      override fun onPause() {
        if (!isFollowed) return
        isFollowed = false
        super.onPause()
      }
    }

  override fun onCreate(state: Bundle?) {
    // Two apps can have shared something, each in a task of its own.
    now?.get()?.finish()
    now = WeakReference(this)
    application.registerActivityLifecycleCallbacks(others)
    // Nothing of React Native can be brought back from an earlier start.
    super.onCreate(null)
    WindowCompat.setDecorFitsSystemWindows(window, false)
    cover = ShareCover(this, ::finish)
  }

  override fun onResume() {
    super.onResume()
    isInFront = true
    tell(true)
  }

  override fun finish() {
    tell(false)
    super.finish()
  }

  private fun tell(isNewest: Boolean) {
    whenInFront?.invoke(isNewest)
    whenInFront = null
  }

  private fun tellOfApp() {
    whenAppIsInFront?.invoke()
    whenAppIsInFront = null
  }

  // The usual way would ask the page of the whole app, which nobody sees now.
  @Deprecated("Android calls it")
  override fun onBackPressed() = finish()

  override fun onDestroy() {
    // Android did not open the app. Nobody may wait for it for ever.
    tellOfApp()
    cover?.end()
    application.unregisterActivityLifecycleCallbacks(others)
    if (now?.get() === this) now = null
    super.onDestroy()
  }

  internal companion object {
    private const val TEXT = "app.grabmux.TEXT"
    private var now: WeakReference<ShareActivity>? = null
    private var starts = 0

    fun intent(context: Context, text: String): Intent =
      Intent(context, ShareActivity::class.java).putExtra(TEXT, text)

    val isOpen: Boolean get() = now?.get()?.isFinishing == false

    /**
     * Answers once this start is in front, or with false when another one has taken its place. React Native hangs a
     * panel on the screen that is in front at that moment. Drawn too early, it went away together with the one before.
     */
    fun ready(order: Int, answer: (Boolean) -> Unit) {
      val open = now?.get()
      when {
        open == null || open.order != order || open.isFinishing -> answer(false)
        open.isInFront -> answer(true)
        else -> open.whenInFront = answer
      }
    }

    /** The panel of the app is drawn. */
    fun shown() {
      val open = now?.get() ?: return
      open.cover?.leave()
      // Android writes into its log how long that took, for docs/android/speed.md.
      open.window.decorView.post { open.reportFullyDrawn() }
    }

    fun close(order: Int) {
      now?.get()?.takeIf { it.order == order }?.finish()
    }

    /** Goes on in the whole app, with this text if the app has not read it yet. Answers once the app is in front. */
    fun goOn(context: Context, text: String?, answer: () -> Unit) {
      val open = now?.get()
      open?.whenAppIsInFront = answer
      (open ?: context).startActivity(ShareEntry.wholeApp(context, text, null))
      open?.finish() ?: answer()
    }
  }
}
