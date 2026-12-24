package com.qpet.mobile;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.MutableContextWrapper;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * One JS clock, WebGL context and save writer for the process. Move the view
 * between containers on the UI thread instead of creating a second renderer.
 */
final class PetSession {
    private final Context app;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final SharedPreferences prefs;
    private final MutableContextWrapper context;
    private final TiltSensor tilt;
    private MainActivity activity;
    private PetOverlayService overlay;
    private WebView web;
    private boolean paused = true;
    private volatile String surface = "{}";
    private volatile String snapshot;
    private volatile String incoming;
    private boolean transferring;
    private boolean querying;

    static PetSession get(Context context) {
        return ((CompanionApp) context.getApplicationContext()).session;
    }

    static boolean tablet(Context context) {
        return context.getResources().getConfiguration().smallestScreenWidthDp >= 600;
    }

    PetSession(CompanionApp context) {
        app = context;
        this.context = new MutableContextWrapper(app);
        tilt = new TiltSensor(app, new TiltSensor.Output() {
            @Override public int rotation() {
                return web == null || web.getDisplay() == null ? 0 : web.getDisplay().getRotation();
            }
            @Override public void onTilt(float right, float down) {
                if (web == null || paused || overlay != null || activity == null) return;
                web.evaluateJavascript("window.QPetSurface && window.QPetSurface.tilt(" +
                        right + "," + down + ")", null);
            }
        });
        prefs = app.getSharedPreferences("companions", Context.MODE_PRIVATE);
        String data = prefs.getString("session", null);
        snapshot = valid(data) ? data : "null";
    }

    private static boolean valid(String data) {
        if (data == null || data.length() > 4 * 1024 * 1024) return false;
        try {
            JSONObject object = new JSONObject(data);
            return object.getInt("version") == 1 &&
                !object.getJSONObject("state").getJSONObject("pet").getString("breed").isEmpty();
        } catch (JSONException invalid) {
            return false;
        }
    }

    boolean ready() {
        return web != null && !"null".equals(snapshot);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private WebView create() {
        WebView view = new WebView(context);
        view.setBackgroundColor(Color.TRANSPARENT);
        view.setHorizontalScrollBarEnabled(false);
        view.setVerticalScrollBarEnabled(false);
        view.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebSettings settings = view.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportZoom(false);
        settings.setGeolocationEnabled(false);
        view.setWebViewClient(new LocalPages(app.getAssets(), this));
        view.addJavascriptInterface(new Host(), "QPetHost");
        return view;
    }

    private void detach() {
        if (web != null && web.getParent() instanceof ViewGroup)
            ((ViewGroup) web.getParent()).removeView(web);
    }

    private void mount(Context owner, ViewGroup target) {
        if (web.getParent() != target) {
            detach();
            context.setBaseContext(owner);
            target.addView(web, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        }
        web.requestFocus();
    }

    void enter(MainActivity owner, ViewGroup room) {
        activity = owner;
        PetOverlayService old = overlay;
        overlay = null;
        boolean first = web == null;
        if (first) {
            context.setBaseContext(owner);
            try {
                web = create();
            } catch (RuntimeException unsupported) {
                owner.renderFailure();
                return;
            }
        }
        mount(owner, room);
        setPaused(false);
        if (first) web.loadUrl(LocalPages.ROOT + (ready() ? "index.html" : "welcome.html"));
        if (old != null) old.close();
    }

    void pause(MainActivity owner) {
        if (activity == owner && overlay == null) setPaused(true);
    }

    void leave(MainActivity owner) {
        if (activity != owner) return;
        activity = null;
        if (overlay == null) release();
    }

    boolean floatInto(PetOverlayService service, ViewGroup target) {
        if (activity == null || !activity.isVisible() || !ready()) return false;
        overlay = service;
        mount(service, target);
        setPaused(false);
        if (activity.moveTaskToBack(true)) return true;
        overlay = null;
        activity.recreate();
        return false;
    }

    void stopFloating(PetOverlayService service) {
        if (overlay != service) return;
        overlay = null;
        setPaused(true);
        detach();
        context.setBaseContext(app);
        if (activity == null) release();
    }

    void screenOff(PetOverlayService service, boolean off) {
        if (overlay == service) setPaused(off);
    }

    private void setPaused(boolean value) {
        paused = value;
        if (value || overlay != null) tilt.enable(false);
        if (web != null && !value) web.onResume();
        refresh();
        if (web != null && value) web.onPause();
        if (!value) offerBackup();
    }

    void refresh() {
        Context owner = overlay != null ? overlay : activity != null ? activity : app;
        String side = overlay != null ? overlay.side() : null;
        surface = "{\"platform\":\"android\",\"tablet\":" + tablet(owner)
                + ",\"large\":" + (overlay != null && overlay.large())
                + ",\"atEdge\":" + (overlay != null && overlay.atEdge())
                + ",\"tilt\":" + tilt.available()
                + ",\"floating\":" + (overlay != null) + ",\"paused\":" + paused
                + ",\"docked\":" + (side == null ? "null" : JSONObject.quote(side)) + "}";
        if (web != null)
            web.evaluateJavascript("window.QPetSurface && window.QPetSurface.set(" + surface + ")", null);
    }

    void message(int resource) {
        String text = app.getString(resource);
        if (web == null || paused) Toast.makeText(app, text, Toast.LENGTH_SHORT).show();
        else web.evaluateJavascript("window.QPetSurface && window.QPetSurface.error(" +
                JSONObject.quote(text) + ")", null);
    }

    void transferMessage(boolean ok) {
        Toast.makeText(app, ok ? R.string.backup_done : R.string.backup_error, Toast.LENGTH_LONG).show();
    }

    static String forBackup(String data) throws JSONException {
        JSONObject snapshot = new JSONObject(data);
        JSONObject config = snapshot.optJSONObject("config");
        if (config!=null) config.remove("weather");
        return snapshot.toString();
    }

    void transfer(Uri uri, boolean exporting) {
        if (transferring || exporting == "null".equals(snapshot)) return;
        final String data = exporting ? snapshot : null;
        transferring = true;
        new Thread(() -> {
            try {
                String text = BackupFiles.transfer(app.getContentResolver(), uri, exporting ? forBackup(data) : null);
                ui.post(() -> {
                    transferring = false;
                    if (exporting) transferMessage(true);
                    else if ("null".equals(snapshot)) {
                        incoming = text;
                        offerBackup();
                    }
                });
            } catch (java.io.IOException | JSONException | RuntimeException e) {
                ui.post(() -> { transferring = false; transferMessage(false); });
            }
        }, "QPet local backup").start();
    }

    void weatherResult(int id, JSONObject value) {
        if (web == null) return;
        String payload = value == null ? "null" : JSONObject.quote(value.toString());
        web.evaluateJavascript("window.QPetSurface && window.QPetSurface.weather(" +
                id + "," + payload + ")",null);
    }

    private boolean inRoom() {
        return ready() && !paused && overlay==null && activity!=null && activity.isVisible();
    }

    private void requestWeather(int id) {
        if (!inRoom() || querying) { weatherResult(id,null); return; }
        final String requested;
        try {
            JSONObject config=new JSONObject(snapshot).getJSONObject("config").getJSONObject("weather");
            if (!config.optBoolean("enabled") || !"open-meteo".equals(config.optString("mode"))) {
                weatherResult(id,null);
                return;
            }
            requested=config.getJSONObject("openMeteo").toString();
        } catch (JSONException unavailable) { weatherResult(id,null); return; }
        querying=true;
        WebView owner=web;
        new Thread(() -> {
            JSONObject fetched=null;
            try { fetched=WeatherClient.query(requested,WeatherClient::get); }
            catch (java.io.IOException | JSONException | RuntimeException ignored) {}
            final JSONObject result=fetched;
            ui.post(() -> {
                querying=false;
                if (web==owner) weatherResult(id,result);
            });
        }, "QPet local forecast").start();
    }

    private void offerBackup() {
        if (web != null && incoming != null && !paused && overlay == null)
            web.evaluateJavascript("window.QPetSurface && window.QPetSurface.importReady()", null);
    }

    boolean back() {
        if (web == null || overlay != null) return false;
        web.evaluateJavascript("window.QPetSurface && window.QPetSurface.back()", null);
        return true;
    }

    void pageReady(WebView view) {
        if (web != view) return;
        refresh();
        offerBackup();
        // Report an outdated WebView or unavailable WebGL instead of showing a blank room.
        String page = view.getUrl();
        ui.postDelayed(() -> {
            if (view != web || page == null || !page.equals(view.getUrl()) || paused) return;
            view.evaluateJavascript("Boolean(window.__qpetReady || (window.intro && document.querySelector('#choices button')))",
                ok -> {
                    if (!"true".equals(ok) && web == view && page.equals(view.getUrl())) rendererGone(view);
                });
        }, 12000);
    }

    void rendererGone(WebView view) {
        if (view != web) return;
        PetOverlayService old = overlay;
        overlay = null;
        release();
        if (old != null) old.close();
        if (activity != null && activity.isVisible()) activity.renderFailure();
    }

    private void release() {
        tilt.enable(false);
        if (web != null) {
            detach();
            web.destroy();
            web = null;
        }
        context.setBaseContext(app);
    }

    // Android calls these on a WebView bridge thread. Read immutable snapshots
    // only. Post all platform/UI operations to the main looper without waiting.
    final class Host {
        @JavascriptInterface public String load() { return snapshot; }
        @JavascriptInterface public String environment() { return surface; }

        @JavascriptInterface public void chooseBackup(boolean exporting) {
            ui.post(() -> {
                if (activity != null && overlay == null && !paused && !transferring && exporting == ready())
                    activity.chooseBackup(exporting);
            });
        }

        @JavascriptInterface public String takeBackup() {
            String data = incoming;
            incoming = null;
            return data;
        }

        @JavascriptInterface public void weatherCredit(boolean licence) {
            ui.post(() -> {
                if (!inRoom()) return;
                Uri link = Uri.parse(licence ? "https://creativecommons.org/licenses/by/4.0/"
                        : "https://open-meteo.com/");
                try { activity.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,link)); }
                catch (android.content.ActivityNotFoundException noBrowser) { /* no browser on this device */ }
            });
        }

        @JavascriptInterface public void locateWeather(int id) {
            ui.post(() -> {
                if (inRoom()) activity.locateWeather(id);
                else weatherResult(id,null);
            });
        }

        @JavascriptInterface public void queryWeather(int id) { ui.post(() -> requestWeather(id)); }

        @JavascriptInterface public void trackGravity(boolean enabled) {
            ui.post(() -> tilt.enable(enabled && ready() && !paused && activity != null
                    && activity.isVisible() && overlay == null));
        }

        @JavascriptInterface public boolean restore(String data) {
            if (!"null".equals(snapshot) || !valid(data)) return false;
            if (!prefs.edit().putString("session", data).commit()) return false;
            snapshot = data;
            return true;
        }

        @JavascriptInterface public void store(String data) {
            if (valid(data) && !data.equals(snapshot)) {
                prefs.edit().putString("session", data).apply();
                snapshot = data;
            }
        }

        @JavascriptInterface public void background() {
            ui.post(() -> {
                if (activity == null || overlay != null) return;
                if (ready()) activity.moveTaskToBack(true);
                else activity.finish();
            });
        }

        @JavascriptInterface public void floatPet() {
            ui.post(() -> { if (activity != null && overlay == null) activity.requestFloating(); });
        }

        @JavascriptInterface public void openApp() {
            ui.post(() -> { if (overlay != null) overlay.openRoom(); });
        }

        @JavascriptInterface public void resizePet() {
            ui.post(() -> { if (overlay != null) overlay.toggleSize(); });
        }

        @JavascriptInterface public void closePet() {
            ui.post(() -> { if (overlay != null) overlay.close(); });
        }

        @JavascriptInterface public void beginDrag() {
            ui.post(() -> { if (overlay != null) overlay.beginDrag(); });
        }

        @JavascriptInterface public void dragBy(float dx, float dy) {
            ui.post(() -> { if (overlay != null) overlay.dragBy(dx, dy); });
        }

        @JavascriptInterface public void endDrag(boolean snap) {
            ui.post(() -> { if (overlay != null) overlay.endDrag(snap); });
        }

        @JavascriptInterface public void undock() {
            ui.post(() -> { if (overlay != null) overlay.undock(); });
        }

        @JavascriptInterface public void notice() {
            ui.post(() -> { if (overlay != null) overlay.notice(); });
        }
    }
}
