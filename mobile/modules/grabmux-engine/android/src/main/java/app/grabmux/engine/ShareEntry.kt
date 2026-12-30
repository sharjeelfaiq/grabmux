package app.grabmux.engine

import android.app.Activity
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Parcelable
import com.facebook.react.ReactApplication
import com.facebook.react.common.LifecycleState

/**
 * Grabmux in the share menu of other apps. It shows nothing and only decides where the text goes: to the panel above
 * the other app, or to the whole app. Every app can send something here, so nothing but the text and the address of a
 * file is taken over, and nothing is ever saved without a press.
 */
class ShareEntry : Activity() {
  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    val text = intent.getStringExtra(Intent.EXTRA_TEXT)?.take(MAX_TEXT)
    // The newer way to ask for it is not in Android 10.
    @Suppress("DEPRECATION")
    val file = intent.getParcelableExtra<Parcelable>(Intent.EXTRA_STREAM) as? Uri
    if (file == null && text != null && isPanelWanted() && !isAppInFront()) {
      startActivity(ShareActivity.intent(this, text))
    } else {
      startActivity(wholeApp(this, text, file))
    }
    finish()
  }

  /** It is in the other half of the screen. Then the link belongs there. React Native also counts an open panel. */
  private fun isAppInFront(): Boolean =
    !ShareActivity.isOpen &&
      (application as ReactApplication).reactHost?.lifecycleState == LifecycleState.RESUMED

  private fun isPanelWanted(): Boolean = wishes(this).getBoolean(PANEL, true)

  internal companion object {
    private const val MAX_TEXT = 4000
    private const val PANEL = "panel"

    private fun wishes(context: Context) = context.getSharedPreferences("share", Context.MODE_PRIVATE)

    /** The settings are in the database of the app, which is not open yet when a link arrives. */
    fun wantPanel(context: Context, isWanted: Boolean) =
      wishes(context).edit().putBoolean(PANEL, isWanted).apply()

    fun wholeApp(context: Context, text: String?, file: Uri?): Intent {
      val app = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
      app.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      if (text == null && file == null) return app
      app.setAction(Intent.ACTION_SEND).removeCategory(Intent.CATEGORY_LAUNCHER)
      text?.let { app.putExtra(Intent.EXTRA_TEXT, it) }
      file?.let {
        app.putExtra(Intent.EXTRA_STREAM, it).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        app.clipData = ClipData.newRawUri(null, it)
      }
      return app
    }
  }
}
