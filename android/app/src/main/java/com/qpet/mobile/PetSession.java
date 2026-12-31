package com.qpet.mobile;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.MutableContextWrapper;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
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
    private String pendingPhoto;
    private int photoRequest;
    private WebView photoOwner;
    private final Runnable photoTimeout=()->photoPermission(false);

    private void beginPhoto(int id, String data) {
        if (id<=0 || photoRequest!=0 || !inRoom() || data==null || data.length()>12*1024*1024) {
            hostResult(id,null);
            return;
        }
        photoRequest=id;
        photoOwner=web;
        pendingPhoto=data;
        String grant=android.Manifest.permission.WRITE_EXTERNAL_STORAGE;
        if (android.os.Build.VERSION.SDK_INT<29 &&
                app.checkSelfPermission(grant)!=android.content.pm.PackageManager.PERMISSION_GRANTED) {
            if (activity.askPermission(grant,MainActivity.SAVE_PHOTO)) ui.postDelayed(photoTimeout,40000);
            else photoPermission(false);
        } else photoPermission(true);
    }

    void photoPermission(boolean granted) {
        if (pendingPhoto==null) return;
        ui.removeCallbacks(photoTimeout);
        String encoded=pendingPhoto;
        pendingPhoto=null;
        if (!granted || photoOwner!=web) { finishPhoto(false); return; }
        new Thread(()->{
            try {
                PetPhotos.write(app,android.util.Base64.decode(encoded,android.util.Base64.NO_WRAP));
                ui.post(()->finishPhoto(true));
            } catch(java.io.IOException | RuntimeException failed) {
                ui.post(()->finishPhoto(false));
            }
        },"QPetPhoto").start();
    }

    private void finishPhoto(boolean saved) {
        JSONObject reply=new JSONObject();
        try { reply.put("saved",saved); } catch(JSONException ignored) {}
        if (web==photoOwner) hostResult(photoRequest,reply);
        photoOwner=null;
        photoRequest=0;
    }
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final AudioHandoff audioHandoff;
    private final SharedPreferences prefs;
    private final MutableContextWrapper context;
    private final TiltSensor tilt;
    private final GardenHaptics gardenHaptics = new GardenHaptics();
    private MainActivity activity;
    private PetOverlayService overlay, parked;
    private WebView web;
    private long mountId;
    private boolean waitingFrame;
    private Runnable pageCheck;
    private long lastSignal;
    private int previousCue;
    private final Runnable probe=this::probeViewport;
    // Count only foreground time in the current host. A delayed resize or
    // missing hardware compositor callback must not leave an invisible pet.
    static final long FRAME_WAIT_MS=45000;
    private final Runnable frameTimeout=this::recoverViewport;
    private boolean probing;
    private boolean paused = true;
    private volatile String surface = "{}";
    private volatile String snapshot;
    private volatile String outgoing;
    private final AdminRoom admin;
    private int hostGeneration;
    private boolean checkingAdmin;
    private final RoomVault vault;
    private final ModelGateway model;
    final CareAlerts care;
    private boolean locked, recovered;
    private volatile String incoming;
    private boolean transferring;
    private boolean querying, updating, checkingVersion;
    private RouterAuth pendingAuth;
    private final ReleaseClient updates;
    final UpdateJob transfer;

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
        model=new ModelGateway(context,vault,ModelGateway::post);
        care=new CareAlerts(context);
        admin=new AdminRoom(context,vault);
        app = context;
        audioHandoff = new AudioHandoff(app,ui,this::refresh);
        updates=new ReleaseClient(app);
        transfer=new UpdateJob(app,updates,this::sendUpdate);
        this.context = new MutableContextWrapper(app);
        tilt = new TiltSensor(app, new TiltSensor.Output() {
            @Override public int rotation() {
                return web == null || web.getDisplay() == null ? 0 : web.getDisplay().getRotation();
            }
            @Override public void onTilt(float right, float down, boolean reset) {
                if (web == null || paused || overlay != null || activity == null) return;
                web.evaluateJavascript("window.QPetSurface && window.QPetSurface.tilt(" +
                        right + "," + down + "," + reset + ")", null);
            }
        });
        prefs = app.getSharedPreferences("companions", Context.MODE_PRIVATE);
        String data = prefs.getString("session", null);
        snapshot = "null";
        if(data!=null || prefs.contains("previous")) {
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
        if(locked || text==null || text.length()>4*1024*1024)return false;
        try {
            JSONObject room=new JSONObject(text);
            if(room.getInt("version")!=1)return false;
            PetRoster next=new PetRoster(room);
            PetRoster past="null".equals(snapshot)?null:new PetRoster(new JSONObject(snapshot));
            if(past!=null&&!next.keeps(past))return false;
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
            // Refresh both snapshots in the same transaction on adoption.
            if(past==null||next.pets.size()>past.pets.size())edit.putString("previous",sealed);
            edit.putString("session",sealed);
            if(commit) { if(!edit.commit())return false; } else edit.apply();
            recovered=false;
            snapshot=text;
            return true;
        } catch(Exception unavailable) {
            ui.post(()->Toast.makeText(app,R.string.save_failed,Toast.LENGTH_LONG).show());
            return false;
        }
    }

    static boolean valid(String data) {
        if (data == null || data.length() > 4 * 1024 * 1024) return false;
        try {
            JSONObject object = new JSONObject(data);
            if(object.getInt("version")!=1)return false;
            new PetRoster(object);
            return true;
        } catch (JSONException invalid) {
            return false;
        }
    }

    boolean ready() {
        return web != null && !"null".equals(snapshot);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private WebView create() {
        WebView view = new WebView(context) {
            @Override public boolean dispatchTouchEvent(android.view.MotionEvent event) {
                if (this == web && !paused && event.getActionMasked()==android.view.MotionEvent.ACTION_DOWN)
                    audioHandoff.touch();
                return super.dispatchTouchEvent(event);
            }
            @Override public void onVisibilityAggregated(boolean visible) {
                super.onVisibilityAggregated(visible);
                CompanionSignals.synchronize();
            }
            @Override protected void onSizeChanged(int w,int h,int oldWidth,int oldHeight) {
                super.onSizeChanged(w,h,oldWidth,oldHeight);
                if(this==web && waitingFrame) requestFrame();
            }
        };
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
        // Honor each packaged page's viewport. The game must reflow across
        // hosts instead of zooming its previous (sometimes 43dp) layout.
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(false);
        settings.setSupportZoom(false);
        settings.setGeolocationEnabled(false);
        view.setWebViewClient(new LocalPages(app.getAssets(), this));
        view.addJavascriptInterface(new Host(), "QPetHost");
        return view;
    }

    private void detach() {
        mountId++;
        waitingFrame=false;
        stopProbes();
        if (web != null && web.getParent() instanceof ViewGroup)
            ((ViewGroup) web.getParent()).removeView(web);
    }

    private void mount(Context owner, ViewGroup target) {
        if (web.getParent() != target) {
            boolean moving = web.getParent()!=null || web.getUrl()!=null;
            detach();
            context.setBaseContext(owner);
            if(moving) {
                // INVISIBLE can suspend requestAnimationFrame in WebView. Hide
                // only the composite and forbid input into the previous UI.
                waitingFrame=true;
                web.setAlpha(0);
                web.setEnabled(false);
                web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
                web.scrollTo(0,0);
            }
            target.addView(web, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        }
        if(!waitingFrame)web.requestFocus();
    }

    private void requestFrame(){
        if(!waitingFrame||paused){stopProbes();return;}
        if(!probing){
            probing=true;
            ui.postDelayed(frameTimeout,FRAME_WAIT_MS);
        }
        ui.removeCallbacks(probe);
        ui.post(probe);
    }
    private void stopProbes(){
        probing=false;
        ui.removeCallbacks(probe);
        ui.removeCallbacks(frameTimeout);
    }
    private void recoverViewport(){
        if(!waitingFrame||paused||web==null)return;
        // Keep stale pixels hidden. In a floating host, offer an explicit
        // return instead of taking focus away from another app.
        if(overlay==null){
            rendererGone(web);
        }else{
            setPaused(true);
            overlay.showReturnButton();
        }
    }

    // A delayed WebView must never reveal the previous room frame. Retry the
    // handshake, not the reveal. Requests carry the current physical viewport.
    private void probeViewport(){
        if(!waitingFrame||paused||web==null)return;
        if(web.isAttachedToWindow()&&web.getWidth()>0&&web.getHeight()>0){
            web.evaluateJavascript("window.QPetSurface?.requestFrame?.("+mountId+","+
                (overlay!=null)+","+web.getWidth()+","+web.getHeight()+")",null);
        }
        ui.postDelayed(probe,1500);
    }

    private boolean sameViewport(long id,int width,int height){
        return waitingFrame && !paused && id==mountId && web!=null && web.isAttachedToWindow()
                && width>0 && height>0 && web.getWidth()==width && web.getHeight()==height;
    }

    // JS acknowledges only after drawing the pet at the new size. Wait for
    // Chromium's compositor too, and ignore late frames from earlier swaps.
    private void present(long id,int width,int height){
        if(!sameViewport(id,width,height))return;
        web.postVisualStateCallback(id,new WebView.VisualStateCallback(){
            @Override public void onComplete(long ticket){
                if(!sameViewport(ticket,width,height))return;
                stopProbes();
                waitingFrame=false;
                web.setEnabled(true);
                web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
                web.setAlpha(1);
                web.requestFocus();
                CompanionSignals.synchronize();
            }
        });
    }

    void enter(MainActivity owner, ViewGroup room) {
        if(locked) {
            new android.app.AlertDialog.Builder(owner).setTitle(R.string.save_protected)
                .setMessage(R.string.save_unreadable)
                .setCancelable(false).setPositiveButton(R.string.close,(d,w)->owner.finish()).show();
            return;
        }
        if(recovered) Toast.makeText(owner,R.string.save_recovered,Toast.LENGTH_LONG).show();
        activity = owner;
        if (overlay != null) {
            parked = overlay;
            overlay = null;
            parked.park();
        }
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
    }

    // Keep the service that was started explicitly in the foreground.
    // An activity covering it temporarily has no visible overlay window.
    boolean resumeFloating(MainActivity owner, boolean explicit) {
        if (activity != owner || parked == null || web == null || !ready()) return false;
        PetOverlayService service=parked;
        ViewGroup frame=service.unpark();
        parked=null;
        if (frame==null) { refresh(); return false; }
        overlay=service;
        mount(service,frame);
        service.syncScreen();
        if (explicit && !owner.moveTaskToBack(true)) {
            overlay=null;
            service.close();
            owner.recreate();
            return false;
        }
        return true;
    }

    void pause(MainActivity owner) {
        if (activity == owner && overlay == null) setPaused(true);
    }

    void leave(MainActivity owner) {
        if (activity != owner) return;
        activity = null;
        if (overlay == null) {
            if (parked != null && owner.isChangingConfigurations() && web != null) {
                // A replacement Activity will reclaim the same paused view.
                // Do not flash the pet over the system UI or keep its old owner.
                detach();
                context.setBaseContext(app);
                return;
            }
            if(parked!=null) { parked.close(); parked=null; }
            release();
        }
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

    // Only called on Android's sticky-service recreation or after an
    // acknowledged WebView renderer loss. Never adopt, start an Activity,
    // or create a second WebView for a room the user is currently viewing.
    boolean restoreOverlay(PetOverlayService service, ViewGroup target) {
        if (locked || "null".equals(snapshot) || overlay != null || parked != null) return false;
        if (activity != null && activity.isVisible() && web != null) {
            parked = service;
            service.park();
            refresh();
            return true;
        }
        boolean first = web == null;
        if (first) {
            context.setBaseContext(service);
            try { web = create(); }
            catch (RuntimeException unsupported) { context.setBaseContext(app); return false; }
        }
        overlay = service;
        mount(service, target);
        setPaused(screenLocked(app));
        if (first) web.loadUrl(LocalPages.ROOT + "index.html");
        return true;
    }

    void stopFloating(PetOverlayService service) {
        if (parked == service) { parked=null; refresh(); return; }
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

    static boolean screenLocked(Context context) {
        try {
            return !context.getSystemService(android.os.PowerManager.class).isInteractive() ||
                context.getSystemService(android.app.KeyguardManager.class).isKeyguardLocked();
        } catch (RuntimeException unavailable) {
            return true;
        }
    }

    void roomFocusChanged(MainActivity owner) {
        if (activity == owner && overlay == null) refresh();
    }

    void checkCare(int jobId){
        if(paused&&overlay==null&&!locked&&!"null".equals(snapshot))care.check(snapshot,System.currentTimeMillis(),true,jobId);
    }

    private void setPaused(boolean value) {
        if(value)admin.cancelHold();
        boolean resuming=paused&&!value;
        paused = value;
        // Attaching to the overlay and its first screen-state callback can both
        // request a resume. Remount the view, but cancel care jobs only once.
        if(resuming)care.foreground(snapshot);
        if(value&&!locked&&!"null".equals(snapshot))care.background(snapshot,overlay!=null||parked!=null);
        if (value || overlay != null) tilt.enable(false);
        if (web != null && !value) audioHandoff.resume(web);
        refresh();
        requestFrame();
        if (web != null && value) audioHandoff.pause(web);
        if (!value){offerBackup();offerUpdate();}
    }

    boolean listeningWindow(){
        return overlay!=null && web!=null && !waitingFrame && !paused && !locked && overlay.side()==null &&
                overlay.visible() && web.isShown() && web.getParent()!=null && !screenLocked(app);
    }

    void signal(int cue){
        long now=android.os.SystemClock.elapsedRealtime();
        if(previousCue==cue && now-lastSignal < 160)return;
        if(!listeningWindow())return;
        previousCue=cue;
        lastSignal=now;
        web.evaluateJavascript("window.QPetSurface?.noticeMotion("+cue+")",null);
    }

    void refresh() {
        CompanionSignals.synchronize();
        Context owner = overlay != null ? overlay : activity != null ? activity : app;
        String side = overlay != null ? overlay.side() : null;
        RoomDisplay display = overlay==null && activity!=null ? activity.display : null;
        boolean consent = CompanionSignals.enabled(app), connected = CompanionSignals.running();
        String next = "{\"platform\":\"android\",\"tablet\":" + tablet(owner)
                + ",\"controlsInsets\":" + (overlay==null && activity!=null ? activity.controlsInsets : "[0,0,0,0]")
                + ",\"controlsRow\":" + (overlay==null && activity!=null ? activity.controlsRow : "null")
                + ",\"keyboardVisible\":" + (overlay==null && activity!=null && activity.keyboardVisible)
                + ",\"refreshRate\":" + (display==null?60:display.refreshRate)
                + ",\"thermal\":" + (display==null?0:display.thermal)
                + ",\"locales\":" + JSONObject.quote(owner.getResources().getConfiguration().getLocales().toLanguageTags())
                + ",\"conserve\":" + (overlay != null && overlay.conserve())
                + ",\"version\":" + JSONObject.quote(updates.installedVersion)
                + ",\"signals\":" + (consent && connected)
                + ",\"signalsEnabled\":" + consent + ",\"signalsConnected\":" + connected
                + ",\"overlayGranted\":" + android.provider.Settings.canDrawOverlays(app)
                + ",\"keepFloating\":" + (overlay != null || parked != null)
                + ",\"large\":" + (overlay != null && overlay.large())
                + ",\"atEdge\":" + (overlay != null && overlay.atEdge())
                + ",\"tilt\":" + tilt.available()
                + ",\"locked\":" + screenLocked(app)
                + ",\"audioInterrupted\":" + audioHandoff.interrupted()
                + ",\"focused\":" + (overlay != null || (activity != null && activity.hasWindowFocus()))
                + ",\"floating\":" + (overlay != null) + ",\"paused\":" + paused
                + ",\"docked\":" + (side == null ? "null" : JSONObject.quote(side)) + "}";
        if (next.equals(surface)) return;
        surface = next;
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

    private void authorizeRouter(int id,String mode) {
        if("cancel".equals(mode)){
            if(pendingAuth!=null)pendingAuth.cancel();
            pendingAuth=null;
            return;
        }
        if(!inRoom()||pendingAuth!=null){hostResult(id,null);return;}
        try{
            if(new JSONObject(model.config()).optBoolean("hasKey")&&!"replace".equals(mode)){
                hostResult(id,null);return;
            }
        }catch(JSONException unavailable){hostResult(id,null);return;}
        int original=model.generation();
        WebView owner=web;
        RouterAuth flow=pendingAuth=new RouterAuth();
        String language=java.util.Locale.getDefault().getLanguage();
        new Thread(()->{
            String key=flow.connect(url->ui.post(()->{
                if(owner!=web||flow!=pendingAuth||!inRoom()){flow.cancel();return;}
                try{activity.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,url));}
                catch(RuntimeException unavailable){flow.cancel();}
            }),language);
            ui.post(()->{
                JSONObject reply=null;
                if(flow==pendingAuth){
                    pendingAuth=null;
                    if(key!=null&&web==owner&&!locked){
                        try{reply=model.authorize(key,original);}
                        catch(Exception ignored){ /* never expose credentials in renderer errors */ }
                    }
                }
                if(web==owner)hostResult(id,reply);
            });
        },"QPet browser approval").start();
    }

    private boolean showUpdate;
    void captureUpdate(android.content.Intent intent){
        if(intent!=null&&UpdateService.OPEN.equals(intent.getAction())){
            intent.setAction(null);
            showUpdate=true;
            ui.post(this::offerUpdate);
        }
    }
    private void offerUpdate(){
        if(!inRoom()||web==null)return;
        sendUpdate();
        if(showUpdate)web.evaluateJavascript("!!window.QPetSurface?.openUpdate?.()",ok->{
            if("true".equals(ok))showUpdate=false;
        });
    }
    private void sendUpdate(){
        if(web!=null&&!paused&&overlay==null)
            web.evaluateJavascript("window.QPetSurface?.progress("+transfer.status()+")",null);
    }
    private void requestUpdate(int id,String op) {
        if(!inRoom()||op==null){hostResult(id,null);return;}
        if("status".equals(op)){hostResult(id,transfer.status());return;}
        if("pause".equals(op)||"cancel".equals(op)){
            if(!updating)hostResult(id,transfer.stop("cancel".equals(op)));
            else hostResult(id,UpdateJob.error("BUSY"));
            return;
        }
        if("probe".equals(op)||"check".equals(op)){
            if(checkingVersion||updating||transfer.active()){hostResult(id,UpdateJob.error("BUSY"));return;}
            checkingVersion=true;
            WebView owner=web;
            new Thread(()->{
                ReleaseClient discovery=new ReleaseClient(app);
                JSONObject info;
                try{info=discovery.checkRelease();}
                catch(Exception failure){
                    String code=discovery.failed(failure);
                    info=UpdateJob.error(code);
                    android.util.Log.i("QPet","Update check v"+updates.installedVersion+" "+code);
                }
                final JSONObject result=info;
                ui.post(()->{
                    checkingVersion=false;
                    if("check".equals(op)&&!result.has("error")&&!transfer.active()){
                        JSONObject saved=transfer.status().optJSONObject("task");
                        if(saved!=null&&(!saved.optString("version").equals(result.optString("version"))||
                            transfer.ready()&&!updates.samePackage(discovery)))transfer.discard();
                        else if(transfer.ready())try{result.put("downloaded",true);}catch(JSONException ignored){}
                    }
                    if(web==owner&&web!=null)hostResult(id,result);
                });
            },"QPet version").start();
            return;
        }
        String path=null;
        switch(op){
            case "home":path="";break;
            case "contributors":path="/graphs/contributors";break;
            case "license":path="/blob/main/LICENSE";break;
            case "releases":path="/releases/latest";break;
            case "resume":case "open":break;
            default:if(!op.startsWith("download:")){hostResult(id,null);return;}
        }
        try{
            if(path!=null){
                activity.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,Uri.parse(ReleaseClient.REPO+path)));
                hostResult(id,new JSONObject());
                return;
            }
            if(updating||transfer.active()){hostResult(id,UpdateJob.error("BUSY"));return;}
            if(!"open".equals(op)){
                boolean resume="resume".equals(op);
                JSONObject status=transfer.start(resume?null:op.substring(9),resume);
                hostResult(id,status);
                if(!resume&&!status.has("error")&&android.os.Build.VERSION.SDK_INT>=33&&
                    app.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED)
                    activity.askPermission(android.Manifest.permission.POST_NOTIFICATIONS,UpdateService.PERMISSION);
                return;
            }
            if(!updates.canInstall()){
                transfer.installResult("VERIFY");
                hostResult(id,UpdateJob.error("VERIFY"));
                return;
            }
            if(!app.getPackageManager().canRequestPackageInstalls()){
                activity.startActivity(new android.content.Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:"+app.getPackageName())));
                hostResult(id,new JSONObject().put("permission",true));
                return;
            }
        }catch(RuntimeException|JSONException failure){
            if(updates.canInstall())transfer.installResult("DENIED");
            try{hostResult(id,UpdateJob.error("DENIED").put("downloaded",updates.canInstall()));}
            catch(JSONException ignored){hostResult(id,UpdateJob.error("DENIED"));}
            return;
        }
        updating=true;
        updates.begin();
        WebView owner=web;
        new Thread(()->{
            String code="";
            boolean saved=false;
            try{
                String current=snapshot;
                saved=valid(current)&&prefs.edit().putString("beforeUpdate",vault.seal(current)).commit();
                if(saved)updates.install();
                else code="BACKUP";
            }catch(Exception failure){code=saved?updates.failed(failure):"BACKUP";}
            String finalCode=code;
            ui.post(()->{
                updating=false;
                JSONObject result;
                try{
                    if(finalCode.isEmpty())result=new JSONObject().put("opened",true);
                    else{
                        android.util.Log.i("QPet","Update install v"+updates.version()+" "+finalCode);
                        transfer.installResult(finalCode);
                        result=UpdateJob.error(finalCode).put("downloaded",transfer.ready());
                    }
                }catch(JSONException ignored){result=UpdateJob.error("INSTALL");}
                if(web==owner)hostResult(id,result);
            });
        },"QPet install").start();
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

    void dismissFloatMenu() {
        if (web != null) web.evaluateJavascript("window.QPetSurface?.dismissFloatMenu()", null);
    }

    boolean back() {
        if (overlay != null) return overlay.dismissMenu();
        if (web == null) return false;
        web.evaluateJavascript("window.QPetSurface && window.QPetSurface.back()", null);
        return true;
    }

    void pageReady(WebView view) {
        if (web != view) return;
        refresh();
        offerBackup();
        offerUpdate();
        // Report an outdated WebView or unavailable WebGL instead of showing a blank room.
        String page = view.getUrl();
        if (pageCheck!=null) ui.removeCallbacks(pageCheck);
        pageCheck = () -> {
            pageCheck=null;
            if (view != web || page == null || !page.equals(view.getUrl()) || paused) return;
            view.evaluateJavascript("Boolean(window.__qpetReady || (window.intro && document.querySelector('#choices button')))",
                ok -> {
                    if (!"true".equals(ok) && web == view && page.equals(view.getUrl())) rendererGone(view);
                });
        };
        ui.postDelayed(pageCheck,12000);
    }

    void rendererGone(WebView view) {
        if (view != web) return;
        PetOverlayService old = overlay!=null?overlay:parked;
        boolean floating = overlay!=null;
        overlay = parked = null;
        release();
        if (floating && old.recoverRenderer()) return;
        if (old != null) old.close();
        if (activity != null && activity.isVisible()) activity.renderFailure();
    }

    private void release() {
        hostGeneration++;
        admin.leave();
        audioHandoff.close();
        if(pageCheck!=null)ui.removeCallbacks(pageCheck);
        pageCheck=null;
        if(pendingAuth!=null)pendingAuth.cancel();
        pendingAuth=null;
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

    // Android's own Clear storage operation also terminates the overlay,
    // scheduled jobs and old process, with no delayed save on shutdown.
    private synchronized boolean clearApplication() {
        android.app.ActivityManager manager=app.getSystemService(android.app.ActivityManager.class);
        if(manager==null || !manager.clearApplicationUserData())return false;
        locked=true;
        snapshot="null";
        return true;
    }

    final class Host {
        private final int generation=hostGeneration;
        @JavascriptInterface public void gardenTouch(String kind) {
            if (!GardenHaptics.accepts(kind)) return;
            long when = android.os.SystemClock.uptimeMillis();
            ui.post(() -> {
                if (generation != hostGeneration || !inRoom() || web == null || !web.isShown() ||
                        !activity.hasWindowFocus() || screenLocked(app)) return;
                gardenHaptics.play(web, kind, when);
            });
        }
        @JavascriptInterface public void adminData(int id,String op) {
            ui.post(()->{
                if(generation!=hostGeneration || !inRoom() || checkingAdmin){hostResult(id,null);return;}
                try {
                    boolean ok=admin.maintain(op,PetSession.this::clearApplication);
                    hostResult(id,new JSONObject().put("ok",ok));
                } catch(RuntimeException|JSONException failed) { hostResult(id,null); }
            });
        }
        @JavascriptInterface public void enterAdmin(int id,String password) {
            ui.post(()->requestAdmin(id,password));
        }
        @JavascriptInterface public String loadAdmin() { return admin.load(); }
        @JavascriptInterface public boolean storeAdmin(String text,boolean commit) { return admin.save(text,commit); }
        @JavascriptInterface public void leaveAdmin() { admin.leave(); }

        @JavascriptInterface public String load() { return snapshot; }

        // The public API exposes anonymous activity, not stream ownership.
        // Never request audio focus or microphone permission for this signal.
        @JavascriptInterface public int mediaPlayers() {
            try {
                android.media.AudioManager audio=app.getSystemService(android.media.AudioManager.class);
                int n=0;
                for(android.media.AudioPlaybackConfiguration p:audio.getActivePlaybackConfigurations()) {
                    if(p.getAudioAttributes().getUsage()==android.media.AudioAttributes.USAGE_MEDIA)n++;
                }
                return n;
            } catch(RuntimeException unavailable){return 0;}
        }
        @JavascriptInterface public void exportPhoto(int id,String data) {
            ui.post(()->beginPhoto(id,data));
        }
        @JavascriptInterface public void exportBackup(String data) {
            if(data==null || data.length()>4*1024*1024 || !ready())return;
            try {
                if(!valid(data) && !"qpet.private.1".equals(new JSONObject(data).optString("format")))return;
                outgoing=forBackup(data);
                chooseBackup(true);
            } catch(JSONException invalid) { ui.post(()->transferMessage(false)); }
        }
        @JavascriptInterface public void floatMenu(boolean open) {
            ui.post(() -> {
                if (overlay != null && (!open || (!paused && !locked))) overlay.menu(open);
            });
        }

        @JavascriptInterface public void windowSignals(boolean enable){
            ui.post(()->{
                if(!inRoom())return;
                CompanionSignals.allow(app,enable);
                if(enable&&!CompanionSignals.running()) {
                    try{activity.startActivity(new android.content.Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS));}
                    catch(RuntimeException unavailable){ CompanionSignals.allow(app,false); }
                }
                refresh();
            });
        }

        @JavascriptInterface public String environment() { return surface; }
        @JavascriptInterface public void highRefresh(boolean enabled) {
            ui.post(()->{
                if (activity!=null && activity.display!=null && overlay==null)
                    activity.display.quality(enabled);
            });
        }
        @JavascriptInterface public void surfaceFrame(long id,int width,int height) {
            ui.post(()->present(id,width,height));
        }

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

        @JavascriptInterface public String carePreferences(){return care.config().toString();}
        @JavascriptInterface public void providerPage(int request,String text) {
            // The settings WebView can select a page, never supply its URL.
            final Uri target;
            try(java.io.BufferedReader reader=new java.io.BufferedReader(new java.io.InputStreamReader(
                    app.getAssets().open("assets/providerPages.json"),java.nio.charset.StandardCharsets.UTF_8))) {
                JSONObject op=new JSONObject(text);
                JSONObject pages=new JSONObject(reader.readLine()).getJSONObject(op.getString("id"));
                target=Uri.parse(pages.getString(op.getString("page")));
                if(!"https".equals(target.getScheme()))throw new IllegalArgumentException();
            }catch(Exception badPage){
                ui.post(()->hostResult(request,null));
                return;
            }
            ui.post(()->{
                if(!inRoom()){hostResult(request,null);return;}
                try{
                    activity.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,target));
                    hostResult(request,new JSONObject());
                }catch(android.content.ActivityNotFoundException|SecurityException failure){
                    hostResult(request,null);
                }
            });
        }
        @JavascriptInterface public String takeCare(){return care.take(snapshot);}
        @JavascriptInterface public void careNotices(int id,String patch) {
            ui.post(()->{
                if(!inRoom()){hostResult(id,null);return;}
                activity.setCareNotices(id,patch);
            });
        }
        @JavascriptInterface public void locateWeather(int id) {
            ui.post(() -> {
                if (inRoom()) activity.locateWeather(id);
                else hostResult(id,null);
            });
        }

        @JavascriptInterface public void update(int id,String op) { ui.post(() -> requestUpdate(id,op)); }
        @JavascriptInterface public void authorizeRouter(int id,String mode){ui.post(()->PetSession.this.authorizeRouter(id,mode));}
        @JavascriptInterface public String modelConfig(){ return model.config(); }
        @JavascriptInterface public String saveModel(String patch){ return model.configure(patch); }
        @JavascriptInterface public void modelRequest(int id,String request) {
            ui.post(()->{
                if(!ready()||paused||web==null){ hostResult(id,null); return; }
                WebView owner=web;
                new Thread(()->{
                    JSONObject reply=model.call(request);
                    ui.post(()->{ if (web==owner) hostResult(id,reply); });
                },"QPet companion").start();
            });
        }
        @JavascriptInterface public void modelHistory(int id) {
            ui.post(()->{
                if(!inRoom()){hostResult(id,null);return;}
                WebView owner=web;
                new Thread(()->{
                    JSONObject history=model.history();
                    ui.post(()->{ if (web==owner) hostResult(id,history); });
                },"QPet counts").start();
            });
        }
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
            return data!=null && !"null".equals(data) && (data.equals(snapshot) || save(data,false));
        }

        // A permanent adoption must survive a process exit immediately after confirmation.
        @JavascriptInterface public boolean commitHome(String data) {
            return data!=null && !"null".equals(data) && (data.equals(snapshot) || save(data,true));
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
            ui.post(() -> {
                if (overlay != null) overlay.close();
                if (parked != null) { parked.close(); parked=null; refresh(); }
            });
        }

        @JavascriptInterface public void beginDragAt(float localX) {
            ui.post(() -> { if (overlay != null) overlay.beginDragAt(localX); });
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
