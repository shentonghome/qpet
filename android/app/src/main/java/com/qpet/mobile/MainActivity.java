package com.qpet.mobile;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager.LayoutParams;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The singleTask activity owns the room. Floating starts only from this visible activity. */
public final class MainActivity extends Activity {
    private FrameLayout room;
    // Physical pixels, in CSS shorthand order. A moving WebView uses these
    // only while hosted in the activity, never in its tiny overlay window.
    String controlsInsets = "[0,0,0,0]";
    String controlsRow = "null";
    boolean keyboardVisible;
    private PetSession session;
    RoomDisplay display;
    private WeatherLocation weather;
    private boolean resumed;
    private boolean awaitingPermission;
    private int fileRequest, careRequest, pendingPermission;
    private String carePatch;
    private boolean external;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        room = new FrameLayout(this);
        room.setBackgroundColor(Color.rgb(255, 251, 242));
        if (Build.VERSION.SDK_INT >= 28) {
            LayoutParams layout = getWindow().getAttributes();
            layout.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(layout);
        }
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        room.setOnApplyWindowInsetsListener(this::applyRoomInsets);
        setContentView(room);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        session = PetSession.get(this);
        display = new RoomDisplay(this,session::refresh);
        session.care.capture(getIntent());
        session.captureUpdate(getIntent());
        weather = new WeatherLocation(this);
        awaitingPermission = saved != null && saved.getBoolean("awaitingPermission");
        fileRequest = saved == null ? 0 : saved.getInt("fileRequest");
    }

    @SuppressWarnings("deprecation")
    private WindowInsets applyRoomInsets(View view, WindowInsets window) {
        // The backdrop and the 3D stage must extend *under* the cutout and
        // gesture strips. Only the on-screen keyboard shortens the WebView.
        Rect safe = new Rect();
        int keyboard;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets bars = window.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.mandatorySystemGestures());
            safe.set(bars.left,bars.top,bars.right,bars.bottom);
            keyboard = window.getInsets(WindowInsets.Type.ime()).bottom;
        } else {
            safe.set(window.getSystemWindowInsetLeft(),window.getSystemWindowInsetTop(),
                    window.getSystemWindowInsetRight(),window.getSystemWindowInsetBottom());
            keyboard = safe.bottom > window.getStableInsetBottom() &&
                    safe.bottom > 64 * getResources().getDisplayMetrics().density ? safe.bottom : 0;
            if (Build.VERSION.SDK_INT >= 28 && window.getDisplayCutout()!=null) {
                android.view.DisplayCutout cut = window.getDisplayCutout();
                safe.left = Math.max(safe.left,cut.getSafeInsetLeft());
                safe.top = Math.max(safe.top,cut.getSafeInsetTop());
                safe.right = Math.max(safe.right,cut.getSafeInsetRight());
                safe.bottom = Math.max(safe.bottom,cut.getSafeInsetBottom());
            }
            if (Build.VERSION.SDK_INT >= 29) {
                Insets swipe = window.getMandatorySystemGestureInsets();
                safe.left = Math.max(safe.left,swipe.left);
                safe.top = Math.max(safe.top,swipe.top);
                safe.right = Math.max(safe.right,swipe.right);
                safe.bottom = Math.max(safe.bottom,swipe.bottom);
            }
        }
        view.setPadding(0,0,0,keyboard);
        String next = "[" + safe.top + "," + safe.right + "," +
                Math.max(0,safe.bottom-keyboard) + "," + safe.left + "]";
        String row = Build.VERSION.SDK_INT >= 30 ?
                topButtonGuards(window, safe, getResources().getDisplayMetrics().density) : "null";
        if (!next.equals(controlsInsets) || !row.equals(controlsRow) || keyboardVisible != (keyboard > 0)) {
            controlsInsets = next;
            controlsRow = row;
            keyboardVisible = keyboard > 0;
            if (session!=null) session.refresh();
        }
        if (Build.VERSION.SDK_INT >= 30) return WindowInsets.CONSUMED;
        if (Build.VERSION.SDK_INT >= 28) window = window.consumeDisplayCutout();
        return window.consumeSystemWindowInsets();
    }

    // The corner buttons handle taps, never a swipe starting at the screen
    // edge. A hidden status bar's pull-down zone or a centre camera need not
    // push the whole row down. Drawers and continuous drags keep the full
    // mandatory gesture and cutout insets above.
    @android.annotation.TargetApi(30)
    static String topButtonGuards(WindowInsets window, Rect safe, float density) {
        Insets bars = window.getInsets(WindowInsets.Type.systemBars());
        int top = bars.top, left = safe.left, right = safe.right;
        Rect hole = new Rect();
        android.view.DisplayCutout camera = window.getDisplayCutout();
        if (camera == null) top = Math.max(top, window.getInsets(WindowInsets.Type.displayCutout()).top);
        if (camera != null) {
            Insets curved = camera.getWaterfallInsets();
            top = Math.max(top, curved.top);
            hole = camera.getBoundingRectTop();
            if (hole.isEmpty() && camera.getSafeInsetTop() > 0) top = safe.top;
            int rowBottom = top + Math.round(72 * density);
            if (camera.getBoundingRectLeft().top > rowBottom) left = Math.max(bars.left, curved.left);
            if (camera.getBoundingRectRight().top > rowBottom) right = Math.max(bars.right, curved.right);
        }
        return "[" + top + "," + left + "," + right + "," + hole.left + "," + hole.right + "]";
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        out.putBoolean("awaitingPermission", awaitingPermission);
        out.putInt("fileRequest", fileRequest);
        super.onSaveInstanceState(out);
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller == null) return;
            controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                    View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
                    View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION |
                    View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        }
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        room.setKeepScreenOn(true);
        immersive();
        external = false;
        session.enter(this, room);
        display.start();
        weather.resume();
        if (awaitingPermission) {
            awaitingPermission = false;
            if (Settings.canDrawOverlays(this)) requestFloating();
            else session.message(R.string.permission_denied);
        }
    }

    @Override protected void onPause() {
        room.setKeepScreenOn(false);
        display.stop();
        resumed = false;
        weather.pause();
        session.pause(this);
        super.onPause();
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (resumed && focused) immersive();
        if (session != null) session.roomFocusChanged(this);
    }

    @Override public void startActivityForResult(Intent intent,int request,Bundle options) {
        // Don't reopen over the permission screen, backup picker or update installer.
        external=true;
        try { super.startActivityForResult(intent,request,options); }
        catch(RuntimeException ex){ external=false; throw ex; }
    }

    @Override protected void onStop() {
        // Recents may finish the Activity before onStop. Only resume an
        // existing user-started service. Finishing the room is not a request
        // to close the floating pet. Keep permission/installer screens clear.
        if (!isChangingConfigurations() && !external && !awaitingPermission &&
                pendingPermission==0 && fileRequest==0)
            session.resumeFloating(this,false);
        super.onStop();
    }

    @Override protected void onDestroy() {
        weather.destroy();
        session.leave(this);
        super.onDestroy();
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        room.requestApplyInsets();
        session.refresh();
    }

    // The activity stays in the same task when launched again from the launcher
    // or the persistent notification. The next onResume reclaims the one view.
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        session.care.capture(intent);
        session.captureUpdate(intent);
        if (resumed) session.enter(this, room);
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        handleBack();
    }

    private void handleBack() {
        if (!session.back()) moveTaskToBack(true);
    }

    // Only a foreground tap may start a permission sheet. Android owns the
    // grant across upgrades, including one-time grants and later revocations.
    boolean askPermission(String permission,int request){
        if(!isVisible()||pendingPermission!=0||awaitingPermission||fileRequest!=0)return false;
        pendingPermission=request;
        try{
            requestPermissions(new String[]{permission},request);
            return true;
        }catch(RuntimeException unavailable){
            pendingPermission=0;
            return false;
        }
    }

    void setCareNotices(int id,String text){
        boolean needsPermission=false;
        try{
            org.json.JSONObject draft=new org.json.JSONObject(text);
            for(String key:new String[]{"feed","water","heal","scoop"})if(draft.optBoolean(key))needsPermission=true;
        }catch(Exception ignored){session.hostResult(id,null);return;}
        if(needsPermission&&Build.VERSION.SDK_INT>=33&&
                checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED){
            if(careRequest!=0){session.hostResult(id,null);return;}
            careRequest=id;carePatch=text;
            if(!askPermission(android.Manifest.permission.POST_NOTIFICATIONS,CareAlerts.PERMISSION)){
                careRequest=0;carePatch=null;
                session.hostResult(id,null);
            }
        }else session.hostResult(id,session.care.configure(text));
    }

    void locateWeather(int id) { weather.request(id); }

    @Override public void onRequestPermissionsResult(int id, String[] permissions, int[] result) {
        super.onRequestPermissionsResult(id,permissions,result);
        if(id==pendingPermission)pendingPermission=0;
        if (id==SAVE_PHOTO) session.photoPermission(result.length>0 &&
                result[0]==android.content.pm.PackageManager.PERMISSION_GRANTED);
        if (id==WeatherLocation.PERMISSION) weather.permissionResult();
        if(id==CareAlerts.PERMISSION&&careRequest!=0){
            session.hostResult(careRequest,session.care.configure(carePatch));
            careRequest=0;carePatch=null;
        }
    }

    boolean isVisible() {
        return resumed && !isFinishing() && !isDestroyed();
    }

    static final int SAVE_PHOTO = 7502;

    void chooseBackup(boolean exporting) {
        if (!isVisible() || fileRequest != 0) return;
        fileRequest = exporting ? BackupFiles.SAVE : BackupFiles.OPEN;
        try {
            startActivityForResult(BackupFiles.picker(exporting), fileRequest);
        } catch (RuntimeException unavailable) {
            fileRequest = 0;
            session.transferMessage(false);
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != fileRequest || (request != BackupFiles.OPEN && request != BackupFiles.SAVE)) return;
        fileRequest = 0;
        if (result == RESULT_OK && data != null && data.getData() != null)
            session.transfer(data.getData(), request == BackupFiles.SAVE);
    }

    void requestFloating() {
        if (!isVisible() || awaitingPermission || pendingPermission!=0 || fileRequest!=0 || !session.ready()) return;
        try {
            if (Settings.canDrawOverlays(this)) {
                if(!session.resumeFloating(this,true))
                    startForegroundService(new Intent(this, PetOverlayService.class));
            } else {
                awaitingPermission = true;
                Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + getPackageName()));
                startActivity(intent);
            }
        } catch (RuntimeException unavailable) {
            awaitingPermission = false;
            session.message(R.string.floating_failed);
        }
    }

    void renderFailure() {
        room.removeAllViews();
        LinearLayout fallback = new LinearLayout(this);
        fallback.setOrientation(LinearLayout.VERTICAL);
        fallback.setGravity(Gravity.CENTER);
        int space = (int) (32 * getResources().getDisplayMetrics().density);
        fallback.setPadding(space, space, space, space);
        TextView hint = new TextView(this);
        hint.setText(R.string.render_failed);
        hint.setTextColor(Color.rgb(33, 86, 73));
        hint.setGravity(Gravity.CENTER);
        hint.setPadding(0, 0, 0, space);
        Button retry = new Button(this);
        retry.setText(R.string.retry);
        retry.setOnClickListener(v -> {
            room.removeAllViews();
            session.enter(this, room);
        });
        fallback.addView(hint);
        fallback.addView(retry);
        room.addView(fallback, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }
}
