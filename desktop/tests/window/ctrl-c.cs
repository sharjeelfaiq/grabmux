// Presses Ctrl+C in the terminal of the program with this number.
using System;
using System.Runtime.InteropServices;

static class Program {
  [DllImport("kernel32.dll")] static extern bool FreeConsole();
  [DllImport("kernel32.dll")] static extern bool AttachConsole(uint program);
  [DllImport("kernel32.dll")] static extern bool SetConsoleCtrlHandler(IntPtr handler, bool isAdded);
  [DllImport("kernel32.dll")] static extern bool GenerateConsoleCtrlEvent(uint key, uint group);

  static int Main(string[] args) {
    FreeConsole();
    if (!AttachConsole(UInt32.Parse(args[0]))) return 1;
    // Not for this program itself.
    SetConsoleCtrlHandler(IntPtr.Zero, true);
    return GenerateConsoleCtrlEvent(0, 0) ? 0 : 1;
  }
}
