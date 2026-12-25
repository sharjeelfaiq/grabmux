package app.grabmux.engine

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInstaller
import android.os.Build
import androidx.core.content.ContextCompat
import java.io.File

/**
 * Hands a new version of Grabmux to Android. Android asks the user, and refuses a file that was
 * not signed with the same key as the installed app.
 */
internal class Installer(private val context: Context, private val onProblem: (String) -> Unit) {
  fun install(file: File) {
    val installer = context.packageManager.packageInstaller
    val options = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
    options.setAppPackageName(context.packageName)
    val id = installer.createSession(options)
    installer.openSession(id).use { session ->
      session.openWrite("grabmux.apk", 0, file.length()).use { target ->
        file.inputStream().use { it.copyTo(target) }
        session.fsync(target)
      }
      listen()
      val mutable = if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
      val answer = Intent(ANSWER).setPackage(context.packageName)
      session.commit(
        PendingIntent.getBroadcast(context, id, answer, PendingIntent.FLAG_UPDATE_CURRENT or mutable).intentSender,
      )
    }
  }

  private fun listen() {
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        when (val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
          PackageInstaller.STATUS_PENDING_USER_ACTION -> {
            @Suppress("DEPRECATION")
            val question = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT) ?: return
            context.startActivity(question.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return
          }
          PackageInstaller.STATUS_SUCCESS -> Unit
          PackageInstaller.STATUS_FAILURE_ABORTED -> onProblem("cancelled")
          else -> onProblem("$status ${intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE).orEmpty()}")
        }
        context.unregisterReceiver(this)
      }
    }
    // Another app must not be able to send this answer, because it can open a window. On versions
    // of Android without this flag, ContextCompat asks for a permission that only Grabmux has.
    ContextCompat.registerReceiver(context, receiver, IntentFilter(ANSWER), ContextCompat.RECEIVER_NOT_EXPORTED)
  }

  private companion object {
    const val ANSWER = "app.grabmux.INSTALL_ANSWER"
  }
}
