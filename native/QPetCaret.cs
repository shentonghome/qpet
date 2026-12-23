// A foreground caret position probe. One request per line, one pair of
// physical screen coordinates or "-" per response. No keyboard hooks, text
// retrieval, window names, logging, IPC servers or background polling.
using System;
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

    [MTAThread]
    static void Main() {
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); }
        catch (EntryPointNotFoundException) { SetProcessDPIAware(); }
        while (Console.ReadLine() != null) {
            string line = "-";
            try {
                line = Position(0);
            } catch (Exception) { /* Provider unavailable or window closed. */ }
            Console.WriteLine(line);
        }
    }
}