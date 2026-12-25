// Only the active flag and the process id of render sessions are inspected.
// This helper never opens a capture device or requests a title or application name.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

internal static class Playback {
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    private class Devices {}
    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IDevices {
        void EnumAudioEndpoints();
        void GetDefaultAudioEndpoint(int flow, int role, out IDevice endpoint);
    }
    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IDevice {
        void Activate(ref Guid iid, uint clsctx, IntPtr args, out IManager manager);
    }
    [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IManager {
        void GetAudioSessionControl();
        void GetSimpleAudioVolume();
        void GetSessionEnumerator(out ISessions sessions);
    }
    [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface ISessions {
        void GetCount(out int n);
        void GetSession(int i, [MarshalAs(UnmanagedType.IUnknown)] out object session);
    }
    [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IControl2 {
        void GetState(out int state);
        // Never called. Preserve the native interface's vtable order.
        void GetDisplayName();
        void SetDisplayName();
        void GetIconPath();
        void SetIconPath();
        void GetGroupingParam();
        void SetGroupingParam();
        void RegisterAudioSessionNotification();
        void UnregisterAudioSessionNotification();
        void GetSessionIdentifier();
        void GetSessionInstanceIdentifier();
        [PreserveSig] int GetProcessId(out int pid);
    }
    [ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IVolume {
        void SetMasterVolume();
        void GetMasterVolume(out float level);
        void SetMute();
        void GetMute([MarshalAs(UnmanagedType.Bool)] out bool muted);
    }
    private static void Release(object value) {
        if(value!=null && Marshal.IsComObject(value)) Marshal.ReleaseComObject(value);
    }
    private static bool Other(string line) {
        var own=new HashSet<int>();
        foreach(string token in line.Split(',')) {
            int id;
            if(!int.TryParse(token,out id) || id<=0) return false;
            own.Add(id);
        }
        IDevices devices=null;
        IDevice device=null;
        IManager manager=null;
        ISessions sessions=null;
        try {
            devices=(IDevices)new Devices();
            devices.GetDefaultAudioEndpoint(0,1,out device);
            Guid iid=typeof(IManager).GUID;
            device.Activate(ref iid,23,IntPtr.Zero,out manager);
            manager.GetSessionEnumerator(out sessions);
            int count;
            sessions.GetCount(out count);
            for(int i=0;i<count;i++) {
                object raw=null;
                try {
                    sessions.GetSession(i,out raw);
                    var control=(IControl2)raw;
                    int state,pid;
                    control.GetState(out state);
                    // Skip ambiguous multi-process and system-sound sessions.
                    if(state!=1 || control.GetProcessId(out pid)!=0 || pid<=0 || own.Contains(pid))continue;
                    var volume=(IVolume)raw;
                    bool muted;
                    float level;
                    volume.GetMute(out muted);
                    volume.GetMasterVolume(out level);
                    if(!muted && level>0.001f)return true;
                } catch (COMException) { /* Session exited. */ }
                finally { Release(raw); }
            }
            return false;
        } finally {
            Release(sessions);Release(manager);Release(device);Release(devices);
        }
    }
    internal static void Serve() {
        string line;
        while((line=Console.ReadLine())!=null) {
            bool active=false;
            try { active=Other(line); } catch (Exception) { /* No output device. */ }
            Console.WriteLine(active?"1":"0");
        }
    }
}
