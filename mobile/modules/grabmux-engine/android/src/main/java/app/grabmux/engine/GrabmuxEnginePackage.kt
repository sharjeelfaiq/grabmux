package app.grabmux.engine

import android.app.Application
import android.content.Context
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package

/** What has to happen before any module exists. Expo finds this class by the name of its file. */
class GrabmuxEnginePackage : Package {
  override fun createApplicationLifecycleListeners(context: Context) = listOf(
    object : ApplicationLifecycleListener {
      override fun onCreate(application: Application) = Internet.prepare(application)
    },
  )
}
