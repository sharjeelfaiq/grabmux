// Tries one thing and says how it went. It runs once outside and once in the room.
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Net;
using System.Net.Sockets;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Threading;

static class Probe
{
    static int Main(string[] args)
    {
        try
        {
            switch (args[0])
            {
                case "env":
                    foreach (string name in new[] { "TEMP", "TMP", "LOCALAPPDATA", "APPDATA", "USERPROFILE" })
                        Console.WriteLine(name + "=" + Environment.GetEnvironmentVariable(name));
                    Console.WriteLine("GetTempPath=" + Path.GetTempPath());
                    return 0;
                case "read": using (var file = File.OpenRead(args[1])) file.ReadByte(); break;
                case "list": Console.WriteLine(Directory.GetFileSystemEntries(args[1]).Length + " names"); break;
                case "write": File.WriteAllText(args[1], "x"); File.Delete(args[1]); break;
                case "registry":
                    using (var key = Microsoft.Win32.Registry.CurrentUser.CreateSubKey("Software\\GrabmuxTrial535")) key.SetValue("a", "b");
                    break;
                case "connect": Connect(args[1], int.Parse(args[2])).Close(); break;
                case "start":
                    var info = new ProcessStartInfo(args[1], args.Length > 2 ? args[2] : "") { UseShellExecute = false };
                    using (var child = Process.Start(info)) { child.WaitForExit(); Console.WriteLine("child ended with " + child.ExitCode); }
                    break;
                case "wait": Console.WriteLine("waiting"); Thread.Sleep(int.Parse(args[1]) * 1000); break;
                case "relay": return Relay(args[1], args[2]);
                case "bridge": return Bridge(args[1], args[2], int.Parse(args[3]));
                default: throw new ArgumentException(args[0]);
            }
            Console.WriteLine("OK");
            return 0;
        }
        catch (Exception error)
        {
            var socket = error as SocketException;
            var native = error as Win32Exception;
            string code = socket != null ? "socket " + socket.ErrorCode : native != null ? "error " + native.NativeErrorCode : "0x" + error.HResult.ToString("X8");
            Console.WriteLine("REFUSED " + error.GetType().Name + " " + code);
            return 1;
        }
    }

    static TcpClient Connect(string host, int port)
    {
        var client = new TcpClient(AddressFamily.InterNetwork);
        var wait = client.BeginConnect(host, port, null, null);
        if (!wait.AsyncWaitHandle.WaitOne(8000)) throw new TimeoutException();
        client.EndConnect(wait);
        return client;
    }

    static void Join(Stream a, Stream b)
    {
        var back = new Thread(() => Pass(b, a)) { IsBackground = true };
        back.Start();
        Pass(a, b);
        back.Join();
    }

    static void Pass(Stream from, Stream to)
    {
        try { from.CopyTo(to); } catch (IOException) { } catch (ObjectDisposedException) { }
        try { to.Close(); } catch (IOException) { }
    }

    /** In the room: a door for programs of the same room. Each connection goes on through a named pipe. */
    static int Relay(string pipe, string portFile)
    {
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        File.WriteAllText(portFile, ((IPEndPoint)listener.LocalEndpoint).Port.ToString());
        Console.WriteLine("listening");
        for (;;)
        {
            var client = listener.AcceptTcpClient();
            new Thread(() =>
            {
                try
                {
                    var way = new NamedPipeClientStream(".", pipe, PipeDirection.InOut, PipeOptions.Asynchronous);
                    way.Connect(5000);
                    Join(client.GetStream(), way);
                }
                catch (Exception error) { Console.WriteLine("relay: " + error.GetType().Name + " 0x" + error.HResult.ToString("X8")); client.Close(); }
            }) { IsBackground = true }.Start();
        }
    }

    /** Outside: takes only this user and this room at the pipe, and goes to one port of this PC. */
    static int Bridge(string pipe, string sid, int port)
    {
        var security = new PipeSecurity();
        security.AddAccessRule(new PipeAccessRule(WindowsIdentity.GetCurrent().User, PipeAccessRights.FullControl, AccessControlType.Allow));
        security.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(sid), PipeAccessRights.ReadWrite, AccessControlType.Allow));
        Console.WriteLine("ready");
        for (;;)
        {
            var server = new NamedPipeServerStream(pipe, PipeDirection.InOut, 16, PipeTransmissionMode.Byte, PipeOptions.Asynchronous, 65536, 65536, security);
            server.WaitForConnection();
            new Thread(() => { using (var client = Connect("127.0.0.1", port)) Join(client.GetStream(), server); }) { IsBackground = true }.Start();
        }
    }
}
