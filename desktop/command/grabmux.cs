// grabmux.exe, the command for the terminal. Grabmux.exe is a program with windows, and Windows gives
// such a program no terminal: nobody could wait for it, read its answer or stop it with Ctrl+C. So this
// small program stands in the terminal and passes on what is typed and answered. All the work is done
// by Grabmux itself, in src/main/terminal/.
//
// The two talk through a pipe that only this Windows user can open. Each message is one line: a
// letter, and behind it the text in base64. A link never stands on a command line.
//
// scripts/build-command.ts builds it with the compiler that is part of Windows, which knows C# 5.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Threading;
using Microsoft.Win32;

[assembly: AssemblyTitle("Grabmux for the terminal")]
[assembly: AssemblyProduct("Grabmux")]

static class Program {
  const int NotSaved = 1;
  const int Stopped = 130;
  /** How long Grabmux may take to clean up after Ctrl+C. */
  const int CleanUpMs = 2000;
  const int StartMs = 40000;
  /** Another Grabmux may be closing just now, so it is started again after this. */
  const int AgainMs = 8000;
  /** So long an AI app may ask nothing before this lets Grabmux go. */
  const int QuietMs = 5 * 60 * 1000;

  static readonly object Writing = new object();
  static readonly UTF8Encoding Utf8 = new UTF8Encoding(false);
  static Stream pipe;
  static Encoding usualEncoding;
  static bool isStopping;
  static int progressLength;
  /** Of an AI app. */
  static readonly object Asking = new object();
  static DateTime lastAsked;

  static int Main(string[] args) {
    if (args.Length == 1 && args[0] == "--add-to-path") return UserPath.Change(Folder, true);
    if (args.Length == 1 && args[0] == "--remove-from-path") return UserPath.Change(Folder, false);
    ShowEveryLetter();
    Console.CancelKeyPress += delegate(object sender, ConsoleCancelEventArgs pressed) {
      pressed.Cancel = true;
      Stop();
    };
    try {
      return args.Length == 1 && args[0] == "mcp" ? PassOn(args) : Ask(args);
    } catch (Exception error) {
      if (!(error is IOException || error is UnauthorizedAccessException || error is TimeoutException)) throw;
      return Fail(error.Message);
    } finally {
      Restore();
    }
  }

  static string Folder {
    get { return Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location); }
  }

  static int Ask(string[] args) {
    using (var connection = Connect()) {
      if (isStopping) return Stopped;
      SayWhatWasTyped(connection, args);
      var code = Listen(connection);
      if (code >= 0) return code;
    }
    return isStopping ? Stopped : Fail("Grabmux was closed before it was ready.");
  }

  static void SayWhatWasTyped(Stream connection, string[] args) {
    pipe = connection;
    foreach (var arg in args) Send('a', arg);
    Send('f', Directory.GetCurrentDirectory());
    if (!Console.IsErrorRedirected) Send('w', "");
    Send('g', "");
  }

  /** Shows what Grabmux says. Answers with the number for the end, or -1 if there is none. */
  static int Listen(Stream connection) {
    using (var lines = new StreamReader(connection, Utf8)) {
      string line;
      while ((line = lines.ReadLine()) != null) {
        if (line.Length == 0) continue;
        var text = Convert.FromBase64String(line.Substring(1));
        if (line[0] == 'x') return Int32.Parse(Utf8.GetString(text));
        Show(line[0], text);
      }
    }
    return -1;
  }

  /**
   * An AI app leaves this program running for days and writes one line for each question. Grabmux is
   * started for a question, and may be closed between two of them.
   */
  static int PassOn(string[] args) {
    if (!Console.IsInputRedirected) return Fail("AI apps start this by themselves. The help of Grabmux says how.");
    new Thread(LetGoWhenQuiet) { IsBackground = true }.Start();
    using (var questions = new StreamReader(Console.OpenStandardInput(), Utf8)) {
      string line;
      while ((line = questions.ReadLine()) != null) {
        if (line.Trim().Length == 0) continue;
        lock (Asking) {
          lastAsked = DateTime.UtcNow;
          if (IsSent(line)) continue;
          StartListening(args);
          Send('i', line);
        }
      }
    }
    return 0;
  }

  static bool IsSent(string line) {
    if (pipe == null) return false;
    try {
      Send('i', line);
      return true;
    } catch (IOException) {
      // Grabmux was closed just now.
    } catch (ObjectDisposedException) {
      // The same, and the other thread has noticed it already.
    }
    return false;
  }

  static void StartListening(string[] args) {
    var connection = Connect();
    SayWhatWasTyped(connection, args);
    new Thread(delegate() {
      try {
        Listen(connection);
      } catch (Exception) {
        // Grabmux was closed, or it was let go here. The next question starts it again.
      }
      lock (Asking) if (pipe == connection) pipe = null;
    }) { IsBackground = true }.Start();
  }

  static void LetGoWhenQuiet() {
    while (true) {
      Thread.Sleep(10000);
      lock (Asking) {
        if (pipe == null || (DateTime.UtcNow - lastAsked).TotalMilliseconds < QuietMs) continue;
        pipe.Dispose();
        pipe = null;
      }
    }
  }

  /** Starts Grabmux, or finds the one that is open, and waits until it has opened the pipe. */
  static NamedPipeServerStream Connect() {
    var random = new byte[16];
    using (var source = new RNGCryptoServiceProvider()) source.GetBytes(random);
    var id = BitConverter.ToString(random).Replace("-", "").ToLowerInvariant();

    var onlyMe = new PipeSecurity();
    onlyMe.AddAccessRule(new PipeAccessRule(
      WindowsIdentity.GetCurrent().User, PipeAccessRights.FullControl, AccessControlType.Allow));
    var server = new NamedPipeServerStream("grabmux-" + id, PipeDirection.InOut, 1,
      PipeTransmissionMode.Byte, PipeOptions.Asynchronous, 0, 0, onlyMe);
    var waiting = server.BeginWaitForConnection(null, null);
    for (var waited = 0; waited < StartMs && !isStopping; waited += AgainMs) {
      Start("--terminal=" + id);
      for (var part = 0; part < AgainMs && !isStopping; part += 100) {
        if (!waiting.AsyncWaitHandle.WaitOne(100)) continue;
        server.EndWaitForConnection(waiting);
        return server;
      }
    }
    if (isStopping) return server;
    throw new TimeoutException(
      "Grabmux did not answer. If this terminal runs as administrator, use a normal one.");
  }

  static void Start(string argument) {
    var app = Path.GetFullPath(Path.Combine(Folder, "..", "..", "Grabmux.exe"));
    if (!File.Exists(app)) throw new FileNotFoundException("Grabmux.exe was not found beside this command.");
    // Otherwise Ctrl+C would end Grabmux too, together with everything else that it is doing.
    Environment.SetEnvironmentVariable("ELECTRON_NO_ATTACH_CONSOLE", "1");
    // With the shell, Grabmux does not keep the output of this program open. The path and the argument
    // are ours, and nothing that was typed is in them.
    Process.Start(new ProcessStartInfo(app, argument) {
      UseShellExecute = true,
      WorkingDirectory = Path.GetDirectoryName(app),
    }).Dispose();
  }

  static void Send(char kind, string text) {
    var bytes = Encoding.ASCII.GetBytes(kind + Convert.ToBase64String(Utf8.GetBytes(text)) + "\n");
    lock (pipe) {
      pipe.Write(bytes, 0, bytes.Length);
      pipe.Flush();
    }
  }

  static void Stop() {
    // Nobody has to press it twice, but may.
    if (isStopping) Exit();
    isStopping = true;
    if (pipe == null) return;
    new Thread(delegate() {
      Thread.Sleep(CleanUpMs);
      Exit();
    }) { IsBackground = true }.Start();
    try {
      Send('s', "");
    } catch (IOException) {
      // It has just ended.
    }
  }

  static void Exit() {
    Restore();
    Environment.Exit(Stopped);
  }

  static void Show(char kind, byte[] text) {
    lock (Writing) {
      if (kind == 'p') {
        ShowProgress(Utf8.GetString(text));
        return;
      }
      ShowProgress("");
      try {
        using (var output = kind == 'o' ? Console.OpenStandardOutput() : Console.OpenStandardError()) {
          output.Write(text, 0, text.Length);
        }
      } catch (IOException) {
        // The program that reads it has ended.
      }
    }
  }

  /** Replaces the line that is there. Without a text, only takes it away. */
  static void ShowProgress(string text) {
    if (text.Length == 0 && progressLength == 0) return;
    var width = Math.Max(Width() - 1, 20);
    if (text.Length > width) text = text.Substring(0, width);
    Console.Error.Write("\r" + text.PadRight(progressLength) + (text.Length == 0 ? "\r" : ""));
    progressLength = text.Length;
  }

  static int Width() {
    try {
      return Console.WindowWidth;
    } catch (IOException) {
      return 80;
    }
  }

  static int Fail(string message) {
    Show('e', Utf8.GetBytes(message + "\n"));
    return NotSaved;
  }

  /** The terminal of Windows shows many letters only in this way. Another program gets the same. */
  static void ShowEveryLetter() {
    try {
      usualEncoding = Console.OutputEncoding;
      if (!Console.IsOutputRedirected || !Console.IsErrorRedirected) Console.OutputEncoding = Utf8;
    } catch (IOException) {
      // There is no terminal, because another program started this one.
    }
  }

  static void Restore() {
    try {
      lock (Writing) ShowProgress("");
      if (usualEncoding != null) Console.OutputEncoding = usualEncoding;
    } catch (IOException) {
      // As above.
    }
  }
}

/** The folders in which a terminal looks for commands. Only those of this Windows user are changed. */
static class UserPath {
  const string Name = "Path";

  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  static extern IntPtr SendMessageTimeout(IntPtr window, uint message, UIntPtr w, string l, uint how, uint ms, out UIntPtr answer);

  public static int Change(string folder, bool isWanted) {
    using (var environment = Registry.CurrentUser.CreateSubKey("Environment")) {
      // As it is written there, so that names like %USERPROFILE% stay names.
      var now = (string)environment.GetValue(Name, "", RegistryValueOptions.DoNotExpandEnvironmentNames);
      var others = new List<string>();
      var isThere = false;
      foreach (var one in now.Split(';')) {
        if (IsSame(one, folder)) isThere = true;
        else others.Add(one);
      }
      if (isThere == isWanted) return 0;
      // Some lists end with a semicolon. Taking the folder away again leaves the list as it was.
      var isClosed = now.EndsWith(";");
      var next = isWanted
        ? now + (now.Length == 0 || isClosed ? "" : ";") + folder + (isClosed ? ";" : "")
        : String.Join(";", others.ToArray());
      var kind = now.Length > 0 ? environment.GetValueKind(Name) : RegistryValueKind.ExpandString;
      environment.SetValue(Name, next, kind);
    }
    // Terminals that are opened from now on know it.
    UIntPtr answer;
    SendMessageTimeout(new IntPtr(0xffff), 0x001A, UIntPtr.Zero, "Environment", 0x0002, 1000, out answer);
    return 0;
  }

  static bool IsSame(string one, string other) {
    return String.Equals(one.Trim().TrimEnd('\\'), other.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase);
  }
}
