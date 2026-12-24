"""One city-level fix via the desktop portal, if installed."""
from gi.repository import Gio, GLib

BUS = "org.freedesktop.portal.Desktop"
ROOT = "/org/freedesktop/portal/desktop"
LOC = "org.freedesktop.portal.Location"
bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
loop = GLib.MainLoop()


def call(target, interface, method, args):
    return bus.call_sync(BUS, target, interface, method, args, None,
                         Gio.DBusCallFlags.NONE, 5000, None).unpack()


def got_location(conn, sender, obj, iface, signal, args):
    handle, data = args.unpack()
    if handle == session:
        print("%.1f %.1f" % (data["Latitude"], data["Longitude"]))
        loop.quit()


def response(conn, sender, obj, iface, signal, args):
    if obj == request and args.unpack()[0] != 0:
        loop.quit()


session, = call(ROOT, LOC, "CreateSession", GLib.Variant("(a{sv})", ({
    "session_handle_token": GLib.Variant("s", "qpetweather"),
    "accuracy": GLib.Variant("u", 2)
},)))
try:
    bus.signal_subscribe(BUS, LOC, "LocationUpdated", ROOT, None, Gio.DBusSignalFlags.NONE, got_location)
    bus.signal_subscribe(BUS, "org.freedesktop.portal.Request", "Response", None, None,
                         Gio.DBusSignalFlags.NONE, response)
    request, = call(ROOT, LOC, "Start", GLib.Variant("(osa{sv})", (session, "", {})))
    GLib.timeout_add_seconds(15, loop.quit)
    loop.run()
finally:
    call(session, "org.freedesktop.portal.Session", "Close", None)
