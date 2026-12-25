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
    private volatile String outgoing;
    private final AdminRoom admin;
    private boolean checkingAdmin;
    private final RoomVault vault;
    private boolean locked, recovered;
    private volatile String incoming;
    private boolean transferring;
    private boolean querying, updating;
    private final ReleaseClient updates;

    static PetSession get(Context context) {
        return ((CompanionApp) context.getApplicationContext()).session;
    }

    static boolean tablet(Context context) {
        return context.getResources().getConfiguration().smallestScreenWidthDp >= 600;
    }

    PetSession(CompanionApp context) {
        this(context,new RoomVault(null));
    }

    PetSession(CompanionApp context, RoomVault vault) {
        this.vault=vault;
        admin=new AdminRoom(context,vault);
        app = context;
        updates=new ReleaseClient(app);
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
        snapshot = "null";
        if(data!=null) {
            try {
                String text=vault.open(data);
                if(valid(text)) snapshot=text;
                else if (new JSONObject(text).optInt("version")>1) locked=true;
            } catch (Exception unreadable) { /* attempt the previous authenticated snapshot */ }
            if(!locked && "null".equals(snapshot)) {
                try {
                    String text=vault.open(prefs.getString("previous",null));
                    if(valid(text)) { snapshot=text; recovered=true; }
                } catch(Exception unreadable) { /* leave existing files untouched */ }
                locked=!recovered;
            }
        }
    }

    private synchronized boolean save(String text,boolean commit) {
        if(locked || !valid(text))return false;
        try {
            String sealed=vault.seal(text);
            SharedPreferences.Editor edit=prefs.edit();
            String old=prefs.getString("session",null);
            if (recovered) edit.putString("damaged",old);
            else if(old!=null) {
                if (!old.startsWith("room1.")) {
                    old=vault.seal(old);
                    edit.putString("before05",old);
                }
                edit.putString("previous",old);
            }
            edit.putString("session",sealed);
            if(commit) { if(!edit.commit())return false; } else edit.apply();
            recovered=false;
            snapshot=text;
            return true;
        } catch(Exception unavailable) {
            ui.post(()->Toast.makeText(app,"小窝没有保存成功，请检查设备解锁状态和可用空间。",Toast.LENGTH_LONG).show());
            return false;
        }
    }

    static boolean valid(String data) {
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
        if(locked) {
            new android.app.AlertDialog.Builder(owner).setTitle("已保留原存档")
                .setMessage("小窝暂时无法读取。请先解锁设备或更新应用，原有数据不会被覆盖。")
                .setCancelable(false).setPositiveButton("关闭",(d,w)->owner.finish()).show();
            return;
        }
        if(recovered) Toast.makeText(owner,"已从上一次保存的进度恢复小窝。",Toast.LENGTH_LONG).show();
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
        final String data = exporting ? outgoing : null;
        outgoing=null;
        if(exporting && data==null) { transferMessage(false); return; }
        transferring = true;
        new Thread(() -> {
            try {
                String text = BackupFiles.transfer(app.getContentResolver(), uri, data);
                ui.post(() -> {
                    transferring = false;
                    if (exporting) transferMessage(true);
                    else if ("null".equals(snapshot)) {
                        incoming = text;
                        offerBackup();
                    }
                });
            } catch (java.io.IOException | RuntimeException e) {
                ui.post(() -> { transferring = false; transferMessage(false); });
            }
        }, "QPet local backup").start();
    }

    void hostResult(int id, JSONObject value) {
        if (web == null) return;
        String payload = value == null ? "null" : JSONObject.quote(value.toString());
        web.evaluateJavascript("window.QPetSurface && window.QPetSurface.result(" +
                id + "," + payload + ")",null);
    }

    private boolean inRoom() {
        return ready() && !paused && overlay==null && activity!=null && activity.isVisible();
    }

    private void requestUpdate(int id,String op) {
        if ("cancel".equals(op)) {
            updates.cancel();
            hostResult(id,null);
            return;
        }
        if (!inRoom() || op==null) { hostResult(id,null); return; }
        String path=null;
        switch(op) {
            case "home":path="";break;
            case "contributors":path="/graphs/contributors";break;
            case "license":path="/blob/main/LICENSE";break;
            case "releases":path="/releases/latest";break;
            case "check":case "download":case "open":break;
            default:hostResult(id,null);return;
        }
        try {
            if (path!=null) {
                activity.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,
                    Uri.parse(ReleaseClient.REPO+path)));
                hostResult(id,new JSONObject());
                return;
            }
            if (updating) { hostResult(id,null); return; }
            if ("open".equals(op)) {
                if (!updates.canInstall()) { hostResult(id,null); return; }
                if (!app.getPackageManager().canRequestPackageInstalls()) {
                    activity.startActivity(new android.content.Intent(
                        android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:"+app.getPackageName())));
                    hostResult(id,new JSONObject().put("permission",true));
                    return;
                }
            }
        } catch(RuntimeException | JSONException failure) { hostResult(id,null); return; }
        updating=true;
        updates.begin();
        WebView owner=web;
        new Thread(() -> {
            JSONObject answer=null;
            try {
                if ("check".equals(op)) answer=updates.checkRelease();
                else if ("download".equals(op)) answer=updates.download(value -> ui.post(() -> {
                    if (web==owner && web!=null)
                        web.evaluateJavascript("window.QPetSurface && window.QPetSurface.progress("+value+")",null);
                }));
                else {
                    String current=snapshot;
                    if (valid(current) && prefs.edit().putString("beforeUpdate",vault.seal(current)).commit()) {
                        updates.install();
                        answer=new JSONObject().put("opened",true);
                    }
                }
            } catch(Exception failure) { /* No unverified URL, exception or private path crosses the bridge. */ }
            final JSONObject result=answer;
            ui.post(() -> {
                updating=false;
                if (web==owner) hostResult(id,result);
            });
        },"QPet release").start();
    }

    private void requestWeather(int id) {
        if (!inRoom() || querying) { hostResult(id,null); return; }
        final String requested;
        try {
            JSONObject config=new JSONObject(snapshot).getJSONObject("config").getJSONObject("weather");
            if (!config.optBoolean("enabled") || !"open-meteo".equals(config.optString("mode"))) {
                hostResult(id,null);
                return;
            }
            requested=config.getJSONObject("openMeteo").toString();
        } catch (JSONException unavailable) { hostResult(id,null); return; }
        querying=true;
        WebView owner=web;
        new Thread(() -> {
            JSONObject fetched=null;
            try { fetched=WeatherClient.query(requested,WeatherClient::get); }
            catch (java.io.IOException | JSONException | RuntimeException ignored) {}
            final JSONObject result=fetched;
            ui.post(() -> {
                querying=false;
                if (web==owner) hostResult(id,result);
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
        updates.cancel();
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
    private void requestAdmin(int id,String password) {
        if(!inRoom() || checkingAdmin) { hostResult(id,null); return; }
        checkingAdmin=true;
        WebView target=web;
        new Thread(()->{
            String result=admin.enter(password);
            ui.post(()->{
                checkingAdmin=false;
                if(target!=web || !inRoom()) {
                    admin.leave();
                    if(target==web)hostResult(id,null);
                    return;
                }
                try { hostResult(id,new JSONObject().put("result",result)); }
                catch(JSONException invalid) { admin.leave();hostResult(id,null); }
            });
        },"QPet admin login").start();
    }

    final class Host {
        @JavascriptInterface public void enterAdmin(int id,String password) {
            ui.post(()->requestAdmin(id,password));
        }
        @JavascriptInterface public String loadAdmin() { return admin.load(); }
        @JavascriptInterface public boolean storeAdmin(String text,boolean commit) { return admin.save(text,commit); }
        @JavascriptInterface public void leaveAdmin() { admin.leave(); }

        @JavascriptInterface public String load() { return snapshot; }
        @JavascriptInterface public void exportBackup(String data) {
            if(data==null || data.length()>4*1024*1024 || !ready())return;
            try {
                if(!valid(data) && !"qpet.private.1".equals(new JSONObject(data).optString("format")))return;
                outgoing=forBackup(data);
                chooseBackup(true);
            } catch(JSONException invalid) { ui.post(()->transferMessage(false)); }
        }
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
                else hostResult(id,null);
            });
        }

        @JavascriptInterface public void update(int id,String op) { ui.post(() -> requestUpdate(id,op)); }
        @JavascriptInterface public void queryWeather(int id) { ui.post(() -> requestWeather(id)); }

        @JavascriptInterface public void trackGravity(boolean enabled) {
            ui.post(() -> tilt.enable(enabled && ready() && !paused && activity != null
                    && activity.isVisible() && overlay == null));
        }

        @JavascriptInterface public boolean restore(String data) {
            if (!"null".equals(snapshot) || !valid(data)) return false;
            return save(data,true);
        }

        @JavascriptInterface public boolean store(String data) {
            return valid(data) && (data.equals(snapshot) || save(data,false));
        }

        // A permanent adoption must survive a process exit immediately after confirmation.
        @JavascriptInterface public boolean commitHome(String data) {
            return valid(data) && (data.equals(snapshot) || save(data,true));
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
