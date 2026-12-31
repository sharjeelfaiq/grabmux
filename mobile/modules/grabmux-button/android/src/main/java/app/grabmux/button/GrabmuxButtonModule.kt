package app.grabmux.button

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What Settings needs for the button over other apps. docs/android/button.md says how to take the whole part out. */
class GrabmuxButtonModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("GrabmuxButton")
    Function("isOn") { isOn(context) }
    AsyncFunction("openAccess") { openAccess(context) }.runOnQueue(Queues.MAIN)
    Function("apps") {
      val picked = Wishes(context).picked
      Apps.installed(context).map { mapOf("id" to it.id, "name" to it.name, "isPicked" to (it.id in picked)) }
    }
    Function("pick") { id: String, isPicked: Boolean ->
      val wishes = Wishes(context)
      wishes.picked = if (isPicked) wishes.picked + id else wishes.picked - id
    }
    AsyncFunction("turnOff") { ButtonService.turnOff() }.runOnQueue(Queues.MAIN)
  }

  private companion object {
    fun nameOf(context: Context) = ComponentName(context, ButtonService::class.java)

    /** Only the user can turn it on, and Android can take it away at any time. */
    fun isOn(context: Context): Boolean {
      val list = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
      return list.orEmpty().split(':').any { ComponentName.unflattenFromString(it) == nameOf(context) }
    }

    /** Many phones then point at the line of Grabmux. The others show the whole list. */
    fun openAccess(context: Context) {
      val name = nameOf(context).flattenToString()
      val place = Bundle().apply { putString(LINE, name) }
      context.startActivity(
        Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
          .putExtra(LINE, name)
          .putExtra(":settings:show_fragment_args", place)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }

    const val LINE = ":settings:fragment_args_key"
  }
}
