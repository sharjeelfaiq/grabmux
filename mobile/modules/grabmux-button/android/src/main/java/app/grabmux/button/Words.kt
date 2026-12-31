package app.grabmux.button

/**
 * The words of Share and Copy link in the languages that Grabmux looks for. An app in another language is only understood
 * where it has a name for its button that Apps.kt knows, and otherwise the user presses Share. Nobody has compared these with
 * the apps themselves yet.
 */
internal object Words {
  private val SHARE = setOf(
    "share", // English
    "شیئر کریں", "شیئر", "اشتراک کریں", // Urdu
    "शेयर करें", "साझा करें", // Hindi
    "مشاركة", // Arabic
    "compartir", // Spanish
    "compartilhar", // Portuguese
    "partager", // French
    "teilen", // German
    "bagikan", // Indonesian
    "paylaş", // Turkish
  )
  private val COPY = setOf(
    "copy link", "copy url",
    "لنک کاپی کریں", "لنک کاپی کرو",
    "लिंक कॉपी करें", "लिंक को कॉपी करें",
    "نسخ الرابط",
    "copiar enlace", "copiar vínculo",
    "copiar link",
    "copier le lien",
    "link kopieren",
    "salin tautan",
    "bağlantıyı kopyala",
  )

  fun isCopy(label: String): Boolean = plain(label) in COPY

  /**
   * Only the whole word, or with a number behind it, as in "Share, 1,204". Something like "Share now" would post, and is
   * never pressed.
   */
  fun isShare(label: String, own: List<String>): Boolean {
    val words = plain(label)
    return own.any(words::startsWith) || words.replace(NUMBER, "") in SHARE
  }

  private fun plain(label: String) = label.trim().lowercase()

  private val NUMBER = Regex("[\\s,.:]*\\d[\\d.,\\s]*[km]?$")
}
