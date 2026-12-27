package app.grabmux.engine

import android.app.NotificationManager
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper

/**
 * Android 14 and newer have this kind of work for long downloads. WorkService may run for six hours in a
 * day, and this has no such limit. Android begins it only while the app can be seen and only with a
 * network, so WorkService begins and this takes over. The work itself is done elsewhere in the app.
 */
class TransferJob : JobService() {
  override fun onStartJob(params: JobParameters): Boolean {
    // Android has opened the app for it. Nothing begins again without the user.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || !WorkService.isWanted) return false
    val mine = this to params
    synchronized(Companion) { running = mine }
    // The same notification as before, so that nothing seems to change.
    val notice = { setNotification(params, WorkService.NOTICE, WorkService.notification(this), JOB_END_NOTIFICATION_POLICY_REMOVE) }
    notice()
    WorkService.end(this)
    // The service takes its notification along, a moment later.
    Handler(Looper.getMainLooper()).postDelayed({ if (running === mine) notice() }, 1000)
    return true
  }

  /** The network is gone, the phone is too hot, or Android has another reason. */
  override fun onStopJob(params: JobParameters): Boolean {
    synchronized(Companion) { running = null }
    if (!WorkService.isWanted) return false
    try {
      WorkService.begin(this)
    } catch (_: IllegalStateException) {
      // Android lets nothing begin now. The app may go on until this comes back.
    }
    // Then Android begins it once more when it can.
    return true
  }

  internal companion object {
    private const val ID = 1

    private var running: Pair<TransferJob, JobParameters>? = null

    val isRunning get() = synchronized(this) { running != null }

    /** Whether Android has accepted it. Then it begins as soon as there is a network. */
    fun isComing(context: Context) = isRunning || scheduler(context).getPendingJob(ID) != null

    /** Answers whether it goes on with this. Android refuses it while another app is in front. */
    fun offer(context: Context): Boolean {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return false
      if (isRunning) return true
      val job = JobInfo.Builder(ID, ComponentName(context, TransferJob::class.java))
        .setUserInitiated(true)
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
        .build()
      return scheduler(context).schedule(job) == JobScheduler.RESULT_SUCCESS
    }

    fun end(context: Context) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return
      val now = synchronized(this) { running.also { running = null } }
      now?.let { (job, params) ->
        job.jobFinished(params, false)
        context.getSystemService(NotificationManager::class.java).cancel(WorkService.NOTICE)
      }
      scheduler(context).cancel(ID)
    }

    private fun scheduler(context: Context) = context.getSystemService(JobScheduler::class.java)
  }
}
