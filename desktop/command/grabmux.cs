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
using System.Web.Script.Serialization;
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
  /** A script allows no more than this. Without a wish, there is no end. */
  static int longestMs = Int32.MaxValue;
  /** Grabmux may clean up this long after that. */
  const int LateMs = 5000;
  /** So long an AI app may ask nothing before this lets Grabmux go. */
  const int QuietMs = 5 * 60 * 1000;

  static readonly object Writing = new object();
  static readonly UTF8Encoding Utf8 = new UTF8Encoding(false);
  static Stream pipe;
  static Encoding usualEncoding;
  static bool isStopping;
  static bool isTooLate;
  /** There is one line of JSON, whatever happens. */
  static bool isForPrograms;
  static bool hasAnswered;
  static int progressLength;
  static bool isForAi;
  /** What Grabmux said beside its answers, like why it cannot start. */
  static string lastSaid;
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
      if (args.Length == 1 && args[0] == "mcp") return PassOn(args);
      isForPrograms = Array.IndexOf(args, "--json") >= 0;
      WatchTheClock(args);
      return Ask(args);
    } catch (FileNotFoundException error) {
      return Fail("not-there", error.Message);
    } catch (NotSupportedException error) {
      return Fail("too-old", error.Message);
    } catch (TimeoutException error) {
      return Fail("no-answer", error.Message);
    } catch (Exception error) {
      return isTooLate ? FailLate() : Fail("unknown", error.Message);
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
      if (isTooLate) return FailLate();
      SayWhatWasTyped(connection, args);
      var code = Listen(connection);
      if (code >= 0) return code;
    }
    if (isTooLate) return FailLate();
    return isStopping ? Stopped : Fail("closed", "Grabmux was closed before it was ready.");
  }

  /** Grabmux says itself that a wrong number is wrong. */
  static void WatchTheClock(string[] args) {
    for (var place = 0; place < args.Length; place++) {
      var text = args[place].StartsWith("--timeout=") ? args[place].Substring(10)
        : args[place] == "--timeout" && place + 1 < args.Length ? args[place + 1] : "";
      int seconds;
      if (Int32.TryParse(text, out seconds) && seconds > 0 && seconds < 1000000) longestMs = seconds * 1000;
    }
    if (longestMs == Int32.MaxValue) return;
    new Thread(delegate() {
      Thread.Sleep(longestMs);
      isTooLate = true;
      try {
        if (pipe != null) Send('t', "");
      } catch (Exception) {
        // It has just ended.
      }
      Thread.Sleep(LateMs);
      // Grabmux does not answer any more.
      var code = FailLate();
      Restore();
      Environment.Exit(code);
    }) { IsBackground = true }.Start();
  }

  static int FailLate() {
    return Fail("too-long", "It took longer than --timeout allows, so Grabmux has stopped it.");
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
    if (!Console.IsInputRedirected) return Fail("wrong-use", "AI apps start this by themselves. The help of Grabmux says how.");
    isForAi = true;
    new Thread(LetGoWhenQuiet) { IsBackground = true }.Start();
    new Thread(Questions.Watch) { IsBackground = true }.Start();
    using (var questions = new StreamReader(Console.OpenStandardInput(), Utf8)) {
      string line;
      while ((line = questions.ReadLine()) != null) {
        if (line.Trim().Length == 0) continue;
        lock (Asking) {
          lastAsked = DateTime.UtcNow;
          if (IsSent(line)) continue;
          try {
            StartListening(args);
          } catch (Exception error) {
            // The AI app hears it as the answer, and may ask again.
            Questions.Add(line, null);
            Questions.GiveUp(null, error.Message);
            continue;
          }
          // If Grabmux closes at once, the other thread hears why, and answers with that.
          IsSent(line);
        }
      }
    }
    return 0;
  }

  static bool IsSent(string line) {
    if (pipe == null) return false;
    try {
      Questions.Add(line, pipe);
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
      lock (Asking) {
        if (pipe == connection) pipe = null;
        Questions.GiveUp(connection, lastSaid ?? "Grabmux was closed before it had an answer. Ask again.");
        lastSaid = null;
      }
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
    for (var waited = 0; waited < StartMs && !isStopping && !isTooLate; waited += AgainMs) {
      Start("--terminal=" + id);
      for (var part = 0; part < AgainMs && !isStopping && !isTooLate; part += 100) {
        if (!waiting.AsyncWaitHandle.WaitOne(100)) continue;
        server.EndWaitForConnection(waiting);
        return server;
      }
    }
    if (isStopping || isTooLate) return server;
    throw new TimeoutException(
      "Grabmux did not answer. Look whether its window asks something. If this terminal runs as administrator, use a normal one.");
  }

  /**
   * Usually it is beside this. The setup file for Claude has only this small program in it, which then
   * looks where the installer puts Grabmux.
   */
  static string FindApp() {
    var beside = Path.GetFullPath(Path.Combine(Folder, "..", "..", "Grabmux.exe"));
    if (File.Exists(beside)) return beside;
    var data = Environment.GetEnvironmentVariable("LOCALAPPDATA");
    if (String.IsNullOrEmpty(data)) data = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    var folder = Path.Combine(data, "Programs", "grabmux");
    var installed = Path.Combine(folder, "Grabmux.exe");
    if (!File.Exists(installed)) {
      throw new FileNotFoundException("Grabmux was not found on this PC. Install it from https://grabmux.app and open it once.");
    }
    // Versions without this command do not know what they are asked here.
    if (!File.Exists(Path.Combine(folder, "resources", "command", "grabmux.exe"))) {
      throw new NotSupportedException("This version of Grabmux is too old for it. Open Grabmux and update it in Settings, under App.");
    }
    return installed;
  }

  static void Start(string argument) {
    var app = FindApp();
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
      if (kind == 'o') hasAnswered = true;
      if (kind == 'e' && isForAi) lastSaid = Utf8.GetString(text).Trim();
      // An answer that comes too late was given already.
      if (kind == 'o' && isForAi && !Questions.IsWanted(Utf8.GetString(text))) return;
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

  /** The kind is a short word for programs, and the message is for people. */
  static int Fail(string kind, string message) {
    lock (Writing) {
      if (isForPrograms && !hasAnswered) {
        var answer = new Dictionary<string, object> {
          { "ok", false }, { "videos", new object[0] }, { "problem", kind }, { "message", message },
        };
        Print(ToJson(answer));
      }
      Show('e', Utf8.GetBytes(message + "\n"));
    }
    return NotSaved;
  }

  /** Only plain letters, whatever Windows uses for text. */
  public static string ToJson(object value) {
    var text = new StringBuilder();
    foreach (var one in new JavaScriptSerializer().Serialize(value)) {
      if (one < 127) text.Append(one);
      else text.Append("\\u").Append(((int)one).ToString("x4"));
    }
    return text.ToString();
  }

  public static void Print(string line) {
    Show('o', Utf8.GetBytes(line + "\n"));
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

/**
 * What an AI app has asked and not heard about yet. AI apps give up after about a minute and then
 * wait for nothing any more, so each question gets an answer before that, also when Grabmux ends.
 */
static class Questions {
  const int LongestMs = 49000;

  class Question {
    public object Id;
    public string Method;
    public DateTime At;
    /** The Grabmux that was asked. */
    public object Asked;
  }

  static readonly Dictionary<string, Question> Open = new Dictionary<string, Question>();

  static Dictionary<string, object> Read(string line) {
    try {
      return new JavaScriptSerializer { MaxJsonLength = Int32.MaxValue }.DeserializeObject(line) as Dictionary<string, object>;
    } catch (ArgumentException) {
      return null;
    } catch (InvalidOperationException) {
      return null;
    }
  }

  static string KeyOf(Dictionary<string, object> message) {
    object id;
    return message != null && message.TryGetValue("id", out id) && id != null ? Program.ToJson(id) : null;
  }

  public static void Add(string line, object asked) {
    var message = Read(line);
    var key = KeyOf(message);
    if (key == null || !message.ContainsKey("method")) return;
    var one = new Question {
      Id = message["id"], Method = message["method"] as string, At = DateTime.UtcNow, Asked = asked,
    };
    lock (Open) Open[key] = one;
  }

  /** False for the answer to a question that has one already. */
  public static bool IsWanted(string line) {
    var message = Read(line);
    var key = KeyOf(message);
    if (key == null || message.ContainsKey("method")) return true;
    lock (Open) return Open.Remove(key);
  }

  /** Answers everything that this Grabmux was asked. */
  public static void GiveUp(object asked, string why) {
    Answer(delegate(Question one) { return one.Asked == asked; }, why);
  }

  public static void Watch() {
    while (true) {
      Thread.Sleep(500);
      var before = DateTime.UtcNow.AddMilliseconds(-LongestMs);
      Answer(delegate(Question one) { return one.At < before; },
        "Grabmux is still working on this. Ask again in a moment.");
    }
  }

  static void Answer(Predicate<Question> isMeant, string why) {
    var meant = new List<Question>();
    lock (Open) foreach (var one in Open.Values) if (isMeant(one)) meant.Add(one);
    foreach (var one in meant) {
      var answer = new Dictionary<string, object> { { "jsonrpc", "2.0" }, { "id", one.Id } };
      if (one.Method == "tools/call") {
        var text = new Dictionary<string, object> { { "type", "text" }, { "text", why } };
        answer["result"] = new Dictionary<string, object> {
          { "resultType", "complete" }, { "content", new object[] { text } }, { "isError", true },
        };
      } else {
        answer["error"] = new Dictionary<string, object> { { "code", -32000 }, { "message", why } };
      }
      Program.Print(Program.ToJson(answer));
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
