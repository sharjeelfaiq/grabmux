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
  /** The whole app came to the front beside it, and React Native follows that one now. */
  private var isReplaced = false
  private var cover: ShareCover? = null

  private val others = object : ActivityLifecycleCallbacks {
    override fun onActivityResumed(activity: Activity) {
      if (activity !is ReactActivity || activity === this@ShareActivity) return
      isReplaced = true
      finish()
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
      override fun getLaunchOptions() = Bundle().apply { putString("text", intent.getStringExtra(TEXT).orEmpty()) }
      // React Native ends the app when something pauses that it does not follow.
      override fun onPause() {
        if (!isReplaced) super.onPause()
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

  // The usual way would ask the page of the whole app, which nobody sees now.
  @Deprecated("Android calls it")
  override fun onBackPressed() = finish()

  override fun onDestroy() {
    cover?.end()
    application.unregisterActivityLifecycleCallbacks(others)
    if (now?.get() === this) now = null
    super.onDestroy()
  }

  internal companion object {
    private const val TEXT = "app.grabmux.TEXT"
    private var now: WeakReference<ShareActivity>? = null

    fun intent(context: Context, text: String): Intent =
      Intent(context, ShareActivity::class.java).putExtra(TEXT, text)

    val isOpen: Boolean get() = now?.get()?.isFinishing == false

    /** The panel of the app is drawn. */
    fun shown() {
      val open = now?.get() ?: return
      open.cover?.leave()
      // Android writes into its log how long that took, for docs/android/speed.md.
      open.window.decorView.post { open.reportFullyDrawn() }
    }

    fun close() {
      now?.get()?.finish()
    }

    /** Goes on in the whole app, with this text if the app has not read it yet. */
    fun goOn(context: Context, text: String?) {
      val open = now?.get()
      (open ?: context).startActivity(ShareEntry.wholeApp(context, text, null))
      open?.finish()
    }
  }
}
