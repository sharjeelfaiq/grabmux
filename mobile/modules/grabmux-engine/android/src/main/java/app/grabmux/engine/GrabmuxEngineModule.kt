package app.grabmux.engine

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What React Native cannot do by itself: start programs, and work with files. */
class GrabmuxEngineModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val engine by lazy { EngineFiles(context) }
  private val downloads by lazy { Downloads(context) }
  private val programs by lazy {
    Programs(
      engine,
      { id, source, lines -> sendEvent("onOutput", mapOf("id" to id, "source" to source, "lines" to lines)) },
      { id, code -> sendEvent("onExit", mapOf("id" to id, "code" to code)) },
    )
  }

  private suspend fun <T> inBackground(work: () -> T): T = withContext(Dispatchers.IO) { work() }

  override fun definition() = ModuleDefinition {
    Name("GrabmuxEngine")
    Events("onOutput", "onExit")

    AsyncFunction("prepare") Coroutine { -> inBackground { engine.prepare() } }
    AsyncFunction("start") Coroutine { id: Int, program: String, args: List<String>, folder: String? ->
      inBackground { programs.start(id, program, args, folder) }
    }
    AsyncFunction("stop") Coroutine { id: Int -> inBackground { programs.stop(id) } }
    AsyncFunction("listPrograms") Coroutine { -> inBackground { programs.list() } }

    Function("folders") {
      mapOf(
        "files" to context.filesDir.path,
        "cache" to context.cacheDir.path,
        "work" to (context.getExternalFilesDir(null) ?: context.filesDir).path,
      )
    }
    AsyncFunction("stat") Coroutine { path: String -> inBackground { Files.stat(path) } }
    AsyncFunction("list") Coroutine { path: String -> inBackground { Files.list(path) } }
    AsyncFunction("readText") Coroutine { path: String -> inBackground { Files.readText(path) } }
    AsyncFunction("writeText") Coroutine { path: String, text: String, append: Boolean ->
      inBackground { Files.writeText(path, text, append) }
    }
    AsyncFunction("makeFolder") Coroutine { path: String -> inBackground { Files.makeFolder(path) } }
    AsyncFunction("move") Coroutine { from: String, to: String -> inBackground { Files.move(from, to) } }
    AsyncFunction("copy") Coroutine { from: String, to: String -> inBackground { Files.copy(from, to) } }
    AsyncFunction("remove") Coroutine { path: String -> inBackground { Files.remove(path) } }
    AsyncFunction("cut") Coroutine { path: String, bytes: Double ->
      inBackground { Files.cut(path, bytes.toLong()) }
    }
    AsyncFunction("freeBytes") Coroutine { path: String -> inBackground { Files.freeBytes(path) } }
    AsyncFunction("sha256") Coroutine { path: String -> inBackground { Files.sha256(path) } }
    AsyncFunction("endOfData") Coroutine { path: String -> inBackground { Files.endOfData(path) } }

    AsyncFunction("saveToDownloads") Coroutine { source: String, name: String, type: String ->
      inBackground { downloads.save(File(source), name, type) }
    }

    OnDestroy { programs.stopAll() }
  }
}
