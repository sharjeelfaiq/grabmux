package app.grabmux.button

import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri

/** An app that the button can stand over. */
internal class OtherApp(
  val id: String,
  val name: String,
  /** The sites that its links lead to. Without any, the button opens the page Statuses. */
  private val hosts: List<String>,
  /** Its own names for the button Share, without the id of the app. They change now and then. */
  val shareIds: List<String> = emptyList(),
  /** What it says on that button beside the usual words of Words.kt. More can follow, like a number. */
  val shareWords: List<String> = emptyList(),
) {
  val hasLinks: Boolean get() = hosts.isNotEmpty()

  /** Only a link of this app is taken from what was copied. Grabmux then checks it like every pasted one. */
  fun linkIn(text: String): String? =
    LINK.findAll(text).map { it.value }.firstOrNull { link ->
      val host = Uri.parse(link).host.orEmpty().lowercase()
      hosts.any { host == it || host.endsWith(".$it") }
    }

  private companion object {
    val LINK = Regex("https://\\S+")
  }
}

/** The manifest of this module names them too, and a test compares both. */
internal object Apps {
  // None of the names in shareIds and shareWords could be looked up while this was written. They are what people report.
  private val ALL = listOf(
    OtherApp(
      "com.instagram.android", "Instagram", listOf("instagram.com"),
      listOf("direct_share_button", "row_feed_button_share"), listOf("send post", "share reel"),
    ),
    OtherApp("com.zhiliaoapp.musically", "TikTok", listOf("tiktok.com"), emptyList(), listOf("share video")),
    OtherApp("com.ss.android.ugc.trill", "TikTok (Asia)", listOf("tiktok.com"), emptyList(), listOf("share video")),
    OtherApp("com.facebook.katana", "Facebook", listOf("facebook.com", "fb.watch"), emptyList(), listOf("share button")),
    OtherApp(
      "com.google.android.youtube", "YouTube", listOf("youtube.com", "youtu.be"), emptyList(), listOf("share this video"),
    ),
    OtherApp("com.whatsapp", "WhatsApp", emptyList()),
    OtherApp("com.whatsapp.w4b", "WhatsApp Business", emptyList()),
  )

  fun of(id: String): OtherApp? = ALL.find { it.id == id }

  fun installed(context: Context): List<OtherApp> = ALL.filter { app ->
    try {
      context.packageManager.getApplicationInfo(app.id, 0).enabled
    } catch (_: PackageManager.NameNotFoundException) {
      false
    }
  }
}
