package app.grabmux.engine

import android.view.View
import com.facebook.react.ReactActivity
import com.facebook.react.defaults.DefaultReactActivityDelegate

/**
 * Lets React Native 0.88 draw only once Android has given the window its size. When the app runs already, React Native
 * would otherwise draw with a provisional size at the same moment as Android measures. The real size could then arrive
 * before the views were there and was lost, so the bar stayed without its words (GM-590).
 */
open class MeasuredDelegate(activity: ReactActivity, name: String) : DefaultReactActivityDelegate(activity, name) {
  override fun loadApp(appKey: String?) {
    val host = reactHost ?: return super.loadApp(appKey)
    val activity = plainActivity
    val surface = host.createSurface(activity, requireNotNull(appKey), composeLaunchOptions())
    val view = requireNotNull(surface.view)
    setReactSurface(surface)
    // The code of the app is read meanwhile, so that the first start takes no longer.
    host.start()
    view.addOnLayoutChangeListener(object : View.OnLayoutChangeListener {
      override fun onLayoutChange(
        changed: View,
        left: Int,
        top: Int,
        right: Int,
        bottom: Int,
        oldLeft: Int,
        oldTop: Int,
        oldRight: Int,
        oldBottom: Int,
      ) {
        if (right <= left || bottom <= top) return
        view.removeOnLayoutChangeListener(this)
        if (!activity.isDestroyed) surface.start()
      }
    })
    activity.setContentView(view)
  }
}
