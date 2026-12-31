// Starts a program in an AppContainer and passes its input and output through. Only for a trial.
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;

#pragma warning disable 0169, 0649 // Windows fills some of the fields.
static class Room
{
    [StructLayout(LayoutKind.Sequential)]
    struct Capabilities { public IntPtr Sid, List; public int Count, Reserved; }

    [StructLayout(LayoutKind.Sequential)]
    struct SidAndAttributes { public IntPtr Sid; public int Attributes; }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct StartupInfo
    {
        public int Size;
        public string Reserved, Desktop, Title;
        public int X, Y, Width, Height, Columns, Rows, Fill, Flags;
        public short Show, Reserved2;
        public IntPtr More, Input, Output, Error, Attributes;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct ProcessInfo { public IntPtr Process, Thread; public int ProcessId, ThreadId; }

    [StructLayout(LayoutKind.Sequential)]
    struct JobLimits
    {
        public long ProcessTime, JobTime;
        public int Flags;
        public UIntPtr Least, Most;
        public int Processes;
        public UIntPtr Affinity;
        public int Priority, Scheduling;
        public ulong Io1, Io2, Io3, Io4, Io5, Io6;
        public UIntPtr ProcessMemory, JobMemory, PeakProcess, PeakJob;
    }

    [DllImport("userenv.dll", CharSet = CharSet.Unicode)]
    static extern int CreateAppContainerProfile(string name, string title, string text, IntPtr capabilities, int count, out IntPtr sid);
    [DllImport("userenv.dll", CharSet = CharSet.Unicode)]
    static extern int DeleteAppContainerProfile(string name);
    [DllImport("userenv.dll", CharSet = CharSet.Unicode)]
    static extern int DeriveAppContainerSidFromAppContainerName(string name, out IntPtr sid);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool ConvertStringSidToSid(string text, out IntPtr sid);
    [DllImport("advapi32.dll", SetLastError = true)]
    static extern bool OpenProcessToken(IntPtr process, int access, out IntPtr token);
    [DllImport("advapi32.dll", SetLastError = true)]
    static extern bool GetTokenInformation(IntPtr token, int what, out int value, int size, out int needed);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool InitializeProcThreadAttributeList(IntPtr list, int count, int flags, ref IntPtr size);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool UpdateProcThreadAttribute(IntPtr list, int flags, IntPtr attribute, IntPtr value, IntPtr size, IntPtr before, IntPtr needed);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CreateProcess(string file, StringBuilder line, IntPtr a, IntPtr b, bool inherit, int flags, IntPtr environment, string folder, ref StartupInfo start, out ProcessInfo info);
    [DllImport("kernel32.dll", EntryPoint = "GetEnvironmentStringsW")]
    static extern IntPtr GetEnvironmentStrings();
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr GetStdHandle(int which);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool SetHandleInformation(IntPtr handle, int mask, int flags);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern int WaitForSingleObject(IntPtr handle, int time);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool GetExitCodeProcess(IntPtr process, out uint code);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern IntPtr CreateJobObject(IntPtr security, string name);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool SetInformationJobObject(IntPtr job, int what, ref JobLimits limits, int size);

    static int Main(string[] args)
    {
        since = Stopwatch.StartNew();
        try
        {
            switch (args[0])
            {
                case "create": return Say(Create(args[1]));
                case "delete": return Say(DeleteAppContainerProfile(args[1]));
                case "sid": Console.WriteLine(SidOf(args[1]).Value); return 0;
                case "grant": Grant(args[1], args[2], args[3] == "write"); return 0;
                case "look": Look(args[1], args[2]); return 0;
                case "revoke": Revoke(args[1], args[2]); return 0;
                case "rights": return Rights(args[1], args[2]);
                default: return Run(args);
            }
        }
        catch (Win32Exception error)
        {
            Console.Error.WriteLine("room: " + error.NativeErrorCode + " " + error.Message);
            return 250;
        }
        catch (Exception error)
        {
            Console.Error.WriteLine("room: " + error.GetType().Name + " " + error.Message);
            return 251;
        }
    }

    static Stopwatch since;

    static int Say(int result)
    {
        Console.WriteLine("0x" + result.ToString("X8") + " after " + since.ElapsedMilliseconds + " ms");
        return result == 0 ? 0 : 1;
    }

    static int Create(string name)
    {
        IntPtr sid;
        return CreateAppContainerProfile(name, name, name, IntPtr.Zero, 0, out sid);
    }

    static SecurityIdentifier SidOf(string name)
    {
        IntPtr sid;
        int result = DeriveAppContainerSidFromAppContainerName(name, out sid);
        if (result != 0) throw new Win32Exception(result);
        return new SecurityIdentifier(sid);
    }

    static FileSystemAccessRule Rule(string name, FileSystemRights rights)
    {
        return new FileSystemAccessRule(SidOf(name), rights,
            InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit, PropagationFlags.None, AccessControlType.Allow);
    }

    static void Grant(string name, string folder, bool write)
    {
        var security = Directory.GetAccessControl(folder, AccessControlSections.Access);
        security.AddAccessRule(Rule(name, write ? FileSystemRights.Modify : FileSystemRights.ReadAndExecute));
        Directory.SetAccessControl(folder, security);
    }

    /** Only that the folder is there, and nothing of what is in it. */
    static void Look(string name, string folder)
    {
        var security = Directory.GetAccessControl(folder, AccessControlSections.Access);
        security.AddAccessRule(new FileSystemAccessRule(SidOf(name), FileSystemRights.ReadAttributes, AccessControlType.Allow));
        Directory.SetAccessControl(folder, security);
    }

    static void Revoke(string name, string path)
    {
        if (File.Exists(path))
        {
            var security = File.GetAccessControl(path, AccessControlSections.Access);
            security.PurgeAccessRules(SidOf(name));
            File.SetAccessControl(path, security);
            return;
        }
        var ofFolder = Directory.GetAccessControl(path, AccessControlSections.Access);
        ofFolder.PurgeAccessRules(SidOf(name));
        Directory.SetAccessControl(path, ofFolder);
    }

    static int Rights(string name, string path)
    {
        FileSystemSecurity security = File.Exists(path)
            ? (FileSystemSecurity)File.GetAccessControl(path, AccessControlSections.Access)
            : Directory.GetAccessControl(path, AccessControlSections.Access);
        string found = "none";
        foreach (FileSystemAccessRule rule in security.GetAccessRules(true, true, typeof(SecurityIdentifier)))
        {
            if (rule.IdentityReference.Equals(SidOf(name))) found = rule.FileSystemRights + (rule.IsInherited ? " (inherited)" : " (own)");
        }
        Console.WriteLine(found);
        return 0;
    }

    static void Check(bool isDone)
    {
        if (!isDone) throw new Win32Exception(Marshal.GetLastWin32Error());
    }

    static IntPtr Put(object value)
    {
        IntPtr place = Marshal.AllocHGlobal(Marshal.SizeOf(value));
        Marshal.StructureToPtr(value, place, false);
        return place;
    }

    static int Run(string[] args)
    {
        string name = null, log = null;
        bool noChild = false, strict = false, noJob = false, ownEnvironment = false;
        // Without a window. A program that may start no other cannot start the host of a console either.
        int console = 0x8000000;
        var capabilities = new List<string>();
        int i = 0;
        for (; args[i] != "--"; i++)
        {
            if (args[i] == "--room") name = args[++i];
            else if (args[i] == "--log") log = args[++i];
            else if (args[i] == "--capability") capabilities.Add("S-1-15-3-" + args[++i]);
            else if (args[i] == "--no-child") noChild = true;
            else if (args[i] == "--strict") strict = true;
            else if (args[i] == "--no-job") noJob = true;
            else if (args[i] == "--detached") console = 8;
            else if (args[i] == "--shared") console = 0;
            else if (args[i] == "--environment") ownEnvironment = true;
            else throw new ArgumentException(args[i]);
        }
        string file = args[++i];
        var line = new StringBuilder(Quote(file));
        while (++i < args.Length) line.Append(' ').Append(Quote(args[i]));

        IntPtr size = IntPtr.Zero;
        InitializeProcThreadAttributeList(IntPtr.Zero, 5, 0, ref size);
        IntPtr list = Marshal.AllocHGlobal(size);
        Check(InitializeProcThreadAttributeList(list, 5, 0, ref size));

        // Only these handles go to the program.
        var start = new StartupInfo { Size = Marshal.SizeOf(typeof(StartupInfo)), Flags = 0x100, Attributes = list };
        start.Input = GetStdHandle(-10);
        start.Output = GetStdHandle(-11);
        start.Error = GetStdHandle(-12);
        var handles = new List<IntPtr>();
        foreach (IntPtr handle in new[] { start.Input, start.Output, start.Error })
        {
            if (handle == IntPtr.Zero || handles.Contains(handle)) continue;
            Check(SetHandleInformation(handle, 1, 1));
            handles.Add(handle);
        }
        IntPtr all = Marshal.AllocHGlobal(IntPtr.Size * handles.Count);
        Marshal.Copy(handles.ToArray(), 0, all, handles.Count);
        Set(list, 0x20002, all, IntPtr.Size * handles.Count);

        if (name != null)
        {
            byte[] sid = new byte[SidOf(name).BinaryLength];
            SidOf(name).GetBinaryForm(sid, 0);
            var room = new Capabilities { Sid = Marshal.AllocHGlobal(sid.Length), Count = capabilities.Count };
            Marshal.Copy(sid, 0, room.Sid, sid.Length);
            int each = Marshal.SizeOf(typeof(SidAndAttributes));
            room.List = Marshal.AllocHGlobal(each * (capabilities.Count + 1));
            for (int c = 0; c < capabilities.Count; c++)
            {
                var one = new SidAndAttributes { Attributes = 4 };
                Check(ConvertStringSidToSid(capabilities[c], out one.Sid));
                Marshal.StructureToPtr(one, IntPtr.Add(room.List, c * each), false);
            }
            Set(list, 0x20009, Put(room), Marshal.SizeOf(room));
        }
        if (noChild) Set(list, 0x2000E, Put(1), 4);
        if (strict) Set(list, 0x2000F, Put(1), 4);

        if (!noJob)
        {
            // Windows ends the program when this one ends, however that happens.
            IntPtr job = CreateJobObject(IntPtr.Zero, null);
            var limits = new JobLimits { Flags = 0x2000 };
            Check(SetInformationJobObject(job, 9, ref limits, Marshal.SizeOf(limits)));
            Set(list, 0x2000D, Put(job), IntPtr.Size);
        }

        ProcessInfo info;
        var clock = Stopwatch.StartNew();
        IntPtr environment = ownEnvironment ? GetEnvironmentStrings() : IntPtr.Zero;
        Check(CreateProcess(file, line, IntPtr.Zero, IntPtr.Zero, true, 0x80000 | 0x400 | console, environment, null, ref start, out info));
        double created = clock.Elapsed.TotalMilliseconds;
        IntPtr token;
        int isRoom = -1, needed;
        if (OpenProcessToken(info.Process, 8, out token)) GetTokenInformation(token, 29, out isRoom, 4, out needed);
        WaitForSingleObject(info.Process, -1);
        uint code;
        Check(GetExitCodeProcess(info.Process, out code));
        if (log != null)
        {
            File.WriteAllText(log, "{\"room\":" + isRoom + ",\"code\":" + code + ",\"created\":" + (int)created
                + ",\"ms\":" + (int)clock.Elapsed.TotalMilliseconds + ",\"pid\":" + info.ProcessId + "}");
        }
        return unchecked((int)code);
    }

    static void Set(IntPtr list, int attribute, IntPtr value, int size)
    {
        Check(UpdateProcThreadAttribute(list, 0, (IntPtr)attribute, value, (IntPtr)size, IntPtr.Zero, IntPtr.Zero));
    }

    /** The way in which programs of Windows read their arguments. */
    static string Quote(string text)
    {
        if (text != "" && text.IndexOfAny(new[] { ' ', '\t', '"' }) < 0) return text;
        var quoted = new StringBuilder("\"");
        int slashes = 0;
        foreach (char c in text)
        {
            if (c == '\\') { slashes++; continue; }
            quoted.Append('\\', c == '"' ? slashes * 2 + 1 : slashes).Append(c);
            slashes = 0;
        }
        return quoted.Append('\\', slashes * 2).Append('"').ToString();
    }
}
