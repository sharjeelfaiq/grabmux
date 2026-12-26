// Stands in for the installed Grabmux.exe. It starts the Grabmux of the tests, which has other options,
// and ends at once.
using System;
using System.Diagnostics;

static class Program {
  static void Main(string[] args) {
    var app = Environment.GetEnvironmentVariable("GRABMUX_TEST_APP");
    var options = Environment.GetEnvironmentVariable("GRABMUX_TEST_OPTIONS");
    Process.Start(new ProcessStartInfo(app, options + " " + args[0]) { UseShellExecute = false });
  }
}
