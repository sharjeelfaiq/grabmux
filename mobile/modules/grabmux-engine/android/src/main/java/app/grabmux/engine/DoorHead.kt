package app.grabmux.engine

import java.io.IOException
import java.io.InputStream

/** What came is no request that Grabmux makes. */
internal class BadHead : IOException("This is no request of Grabmux")

/** The first lines of a request. Anything unusual is refused, because only Grabmux on another device has to be understood. */
internal class DoorHead private constructor(val method: String, val url: String, val length: Long) {
  companion object {
    private val FIRST = Regex("(POST|GET|PUT) (/[\\x21-\\x7E]*) HTTP/1\\.1")
    private val NAME = Regex("[A-Za-z0-9-]+")
    private val NUMBER = Regex("[0-9]{1,15}")
    private const val END = "\r\n\r\n"

    /**
     * Null if the other device has ended the connection before it said anything. "begun" is called with the first letter, and
     * "most" is for all lines together.
     */
    fun read(input: InputStream, most: Int, begun: () -> Unit): DoorHead? {
      val text = StringBuilder()
      while (!text.endsWith(END)) {
        val letter = input.read()
        if (letter < 0) {
          if (text.isEmpty()) return null
          throw BadHead()
        }
        if (text.isEmpty()) begun()
        val isPlain = letter in 32..126 || letter == 13 || letter == 10
        if (!isPlain || text.length == most) throw BadHead()
        text.append(letter.toChar())
      }
      return parse(text.substring(0, text.length - END.length).split("\r\n"))
    }

    private fun parse(lines: List<String>): DoorHead {
      val (method, url) = FIRST.matchEntire(lines[0])?.destructured ?: throw BadHead()
      val headers = lines.drop(1).map { line ->
        val name = line.substringBefore(':', "")
        // Also a line that would go on with the one before, or that holds half of an end.
        if (!NAME.matches(name) || line.any { it < ' ' }) throw BadHead()
        name.lowercase() to line.substringAfter(':').trim()
      }
      // Two devices that disagree about where a request ends could be made to read a part of it as the next one.
      if (headers.any { (name) -> name == "transfer-encoding" }) throw BadHead()
      val lengths = headers.filter { (name) -> name == "content-length" }.map { (_, value) -> value }
      if (lengths.size > 1 || !lengths.all(NUMBER::matches)) throw BadHead()
      val length = lengths.firstOrNull()?.toLong()
      if (method == "GET") {
        if (length != null && length != 0L) throw BadHead()
      } else if (length == null) {
        throw BadHead()
      }
      return DoorHead(method, url, length ?: 0)
    }
  }
}
