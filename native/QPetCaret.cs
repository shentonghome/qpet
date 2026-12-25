// A foreground caret position probe. One request per line, one pair of
// physical screen coordinates or "-" per response. No keyboard hooks, text
// retrieval, window names, logging, IPC servers or background polling.
using System;
using System.Threading;
using System.Runtime.InteropServices;
using Accessibility;
using System.Windows.Automation;

internal static class QPetCaret {
    [StructLayout(LayoutKind.Sequential)]
    struct Point { public int x, y; }
    [StructLayout(LayoutKind.Sequential)]
    struct Rect { public int left, top, right, bottom; }
    [StructLayout(LayoutKind.Sequential)]
    struct ThreadInfo {
        public int size, flags;
        public IntPtr active, focus, capture, menu, move, caret;
        public Rect bounds;
    }

    [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint thread, ref ThreadInfo info);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr window, ref Point point);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Rect rect);
    [DllImport("oleacc.dll")] static extern int AccessibleObjectFromWindow(
        IntPtr window, uint id, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IAccessible obj);

    static bool InWindow(Rect window, int x, int y) {
        return x >= window.left && x < window.right && y >= window.top && y < window.bottom;
    }

    static bool Locate(uint thread, out Point pt) {
        pt = new Point();
        var info = new ThreadInfo { size = Marshal.SizeOf(typeof(ThreadInfo)) };
        Rect rect;
        if (!GetGUIThreadInfo(thread, ref info) || info.focus == IntPtr.Zero ||
            !GetWindowRect(info.active, out rect)) return false;
        // Native edits, including the system text caret used by many IMEs.
        if (info.caret != IntPtr.Zero && info.bounds.bottom > info.bounds.top) {
            pt.x = info.bounds.left;
            pt.y = (info.bounds.top + info.bounds.bottom) / 2;
            if (ClientToScreen(info.caret, ref pt) && InWindow(rect, pt.x, pt.y)) return true;
        }
        if (thread != 0) return false;
        // Chromium and some custom editors expose a virtual accessibility caret.
        Guid iid = typeof(IAccessible).GUID;
        foreach (var handle in new [] { info.focus, info.active }) {
            IAccessible caret = null;
            try {
                if (AccessibleObjectFromWindow(handle, 0xfffffff8, ref iid, out caret) == 0 && caret != null) {
                    int w, h;
                    caret.accLocation(out pt.x, out pt.y, out w, out h, 0);
                    pt.y += h / 2;
                    if (h > 0 && h < 1024 && InWindow(rect, pt.x, pt.y)) return true;
                }
            } catch (COMException) {
            } finally {
                if (caret != null && Marshal.IsComObject(caret)) Marshal.ReleaseComObject(caret);
            }
            if (info.active == info.focus) break;
        }
        // A collapsed selection can also have a rectangle in a UIA text provider.
        var el = AutomationElement.FocusedElement;
        object value;
        if (el == null || el.Current.IsPassword ||
            !el.TryGetCurrentPattern(TextPattern.Pattern, out value)) return false;
        var ranges = ((TextPattern)value).GetSelection();
        if (ranges == null || ranges.Length != 1) return false;
        var boxes = ranges[0].GetBoundingRectangles();
        if (boxes.Length != 1 || boxes[0].IsEmpty || boxes[0].Width > 8) return false;
        pt.x = (int)boxes[0].X;
        pt.y = (int)(boxes[0].Y + boxes[0].Height / 2);
        return InWindow(rect, pt.x, pt.y);
    }

    internal static string Position(uint thread) {
        Point pt;
        return Locate(thread, out pt) ? pt.x + " " + pt.y : "-";
    }

    // A message-only window receives copies of mouse reports. Leave normal input
// routing alone. The only fields read from RAWMOUSE are wheel flags and delta.
sealed class ScrollWindow : System.Windows.Forms.NativeWindow {
    [StructLayout(LayoutKind.Sequential)]
    struct Device {
        public ushort page, usage;
        public uint flags;
        public IntPtr target;
    }

    [DllImport("user32.dll")]
    static extern bool RegisterRawInputDevices(ref Device device, uint count, uint size);

    [DllImport("user32.dll")]
    static extern uint GetRawInputData(IntPtr handle, uint command, IntPtr data, ref uint size, uint header);

    const int WM_INPUT = 0xff, RI_MOUSE_WHEEL = 0x400, RIDEV_INPUTSINK = 0x100;
    const uint RID_INPUT = 0x10000003;
    readonly int header = 8 + 2 * IntPtr.Size;
    readonly IntPtr report = Marshal.AllocHGlobal(64);

    protected override void WndProc(ref System.Windows.Forms.Message m) {
        if (m.Msg == WM_INPUT) {
            uint size = 64;
            uint bytes = GetRawInputData(m.LParam, RID_INPUT, report, ref size, (uint)header);
            if (bytes != uint.MaxValue && bytes >= header + 8 &&
                Marshal.ReadInt32(report) == 0 &&
                (Marshal.ReadInt16(report, header + 4) & RI_MOUSE_WHEEL) != 0) {
                int delta = Marshal.ReadInt16(report, header + 6);
                if (delta != 0) { Interlocked.Add(ref travel, Math.Abs(delta)); Interlocked.Exchange(ref dir, Math.Sign(delta)); }
            }
        }
        base.WndProc(ref m);
    }


        static int travel, dir;
        static bool started;
        static void Listen() {
            ScrollWindow window = null;
            try {
                window = new ScrollWindow();
                window.CreateHandle(new System.Windows.Forms.CreateParams { Parent = new IntPtr(-3) });
                Device d = new Device { page=1, usage=2, flags=RIDEV_INPUTSINK, target=window.Handle };
                if (RegisterRawInputDevices(ref d, 1, (uint)Marshal.SizeOf(d)))
                    System.Windows.Forms.Application.Run();
            } catch (Exception) { /* Caret probing still works without wheel input. */ }
            finally {
                if (window != null) {
                    window.DestroyHandle();
                    Marshal.FreeHGlobal(window.report);
                }
            }
        }
        [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int state);
        internal static string Sample() {
            if (!started) {
                started=true;
                new Thread(Listen) { IsBackground=true }.Start();
            }
            int amount=Interlocked.Exchange(ref travel,0);
            if (amount>0) {
                int state;
                if (SHQueryUserNotificationState(out state)==0 && state>=1 && state<=4) amount=0;
            }
            return " " + Math.Min(4096,amount) + " " + dir;
        }
    }

    private static void Locate() {
        try {
            using (var watcher = new System.Device.Location.GeoCoordinateWatcher(
                       System.Device.Location.GeoPositionAccuracy.Default)) {
                if (!watcher.TryStart(false, TimeSpan.FromSeconds(12))) return;
                var pos = watcher.Position;
                if (pos.Location.IsUnknown || DateTimeOffset.Now - pos.Timestamp > TimeSpan.FromHours(1)) return;
                Console.WriteLine(string.Format(System.Globalization.CultureInfo.InvariantCulture,
                    "{0:F1} {1:F1}", pos.Location.Latitude, pos.Location.Longitude));
            }
        } catch (Exception) { /* The settings sheet offers manual input. */ }
    }

    [MTAThread]
    static void Main(string[] args) {
        if (args.Length == 2 && args[0] == "--dictate") {
            Dictation.Run(args[1]);
            return;
        }
        if (args.Length == 1 && args[0] == "--playback") {
            Playback.Serve();
            return;
        }
        // This separate invocation cannot be started by a polling request.
        if (args.Length == 1 && args[0] == "--locate") {
            Locate();
            return;
        }
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); }
        catch (EntryPointNotFoundException) { SetProcessDPIAware(); }
        string request;
        while ((request=Console.ReadLine()) != null) {
            string line = "-";
            try {
                line = Position(0);
            } catch (Exception) { /* Provider unavailable or window closed. */ }
            Console.WriteLine(line + (request=="w" ? ScrollWindow.Sample() : ""));
        }
    }
}
