package app.grabmux.engine

import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.concurrent.ConcurrentHashMap
import kotlin.concurrent.thread

/** Runs programs with a list of arguments, never through a shell. */
internal class Programs(
  private val files: EngineFiles,
  private val onOutput: (id: Int, source: String, lines: List<String>) -> Unit,
  private val onExit: (id: Int, code: Int) -> Unit,
) {
  private val running = ConcurrentHashMap<Int, Int>()

  /** The caller chooses the number, so that it can listen before the first line arrives. */
  fun start(
    id: Int,
    program: String,
    args: List<String>,
    folder: String?,
    extra: Map<String, String>,
    input: InputStream?,
  ) {
    val file = File(program)
    if (!files.isOwnProgram(file)) throw IOException("Refusing to run $program: it is not a part of Grabmux")
    val builder = ProcessBuilder(listOf(files.runner.path, file.path) + args)
    folder?.let { builder.directory(File(it)) }
    builder.environment().apply {
      clear()
      putAll(files.environment())
      putAll(extra)
    }
    val process = builder.start()
    if (input == null) process.outputStream.close()
    else thread(name = "grabmux-stdin-$id") { give(input, process.outputStream) }
    val output = process.inputStream.buffered()
    // The runner makes a group of its own for the program, and names it in the first line.
    val group = readFirstLine(output).removePrefix(GROUP).toIntOrNull()
    if (group == null) {
      process.destroy()
      throw IOException("${file.name} could not be started")
    }
    running[id] = group
    val readers = listOf("stdout" to output, "stderr" to process.errorStream).map { (source, stream) ->
      thread(name = "grabmux-$source-$id") { readLines(id, source, stream) }
    }
    thread(name = "grabmux-exit-$id") {
      val code = process.waitFor()
      readers.forEach { it.join() }
      running.remove(id)
      onExit(id, code)
    }
  }

  /** A program that has read enough closes its end. */
  private fun give(input: InputStream, output: OutputStream) = try {
    input.use { from -> output.use { from.copyTo(it, BUFFER_BYTES) } }
  } catch (_: IOException) {
    // The program has ended.
  }

  /** Ends a program and everything it started. */
  fun stop(id: Int) {
    val group = running[id] ?: return
    try {
      Os.kill(-group, OsConstants.SIGKILL)
    } catch (error: ErrnoException) {
      // It has just ended by itself.
      if (error.errno != OsConstants.ESRCH) throw error
    }
  }

  fun stopAll() = running.keys.forEach(::stop)

  /** The programs of this app that are still there, also ones that lost their parent. */
  fun list(): List<String> = File("/proc").listFiles { file -> file.name.all(Char::isDigit) }.orEmpty()
    .mapNotNull { process ->
      try {
        // Android shows an app only its own processes.
        val program = File(Os.readlink("${process.path}/exe"))
        program.name.takeIf { files.isOwnProgram(program) }
      } catch (_: ErrnoException) {
        null
      }
    }

  private fun readFirstLine(stream: InputStream): String {
    val line = StringBuilder()
    while (true) {
      val next = stream.read()
      if (next < 0 || next == '\n'.code) return line.toString()
      line.append(next.toChar())
    }
  }

  /** Lines that arrive together are sent together, because each message has a cost. */
  private fun readLines(id: Int, source: String, stream: InputStream) {
    val waiting = ArrayList<String>()
    fun send() {
      if (waiting.isEmpty()) return
      onOutput(id, source, ArrayList(waiting))
      waiting.clear()
    }
    try {
      stream.bufferedReader().use { reader ->
        while (true) {
          val line = reader.readLine() ?: break
          waiting.add(line)
          if (!reader.ready() || waiting.size >= MAX_LINES) send()
        }
      }
    } catch (_: IOException) {
      // The program was stopped.
    }
    send()
  }

  private companion object {
    const val GROUP = "grabmux-group "
    const val MAX_LINES = 200
    const val BUFFER_BYTES = 256 * 1024
  }
}
