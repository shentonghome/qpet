package com.qpet.mobile;

import android.app.AppOpsManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.view.Display;
import android.view.Gravity;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.WindowMetrics;
import android.widget.Button;
import android.widget.FrameLayout;

/** Only the user's explicit, visible floating session is eligible for system recreation. */
public final class PetOverlayService extends Service {
    private static final String CHANNEL = "pet-window";
    private static final String STOP = "com.qpet.mobile.CLOSE_OVERLAY";
    private static final int TYPE = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final OverlayGeometry box = new OverlayGeometry();
    private boolean layoutQueued;
    private final Runnable place = () -> {
        layoutQueued = false;
        resize();
    };
    private boolean conserve;
    private Runnable stopHeat;
    private long lastRecovery;
    private android.content.SharedPreferences preference() {
        // A null Intent from Android may resume a running session. No job,
        // receiver, app launch or boot path starts a service from this flag.
        return getSharedPreferences("pet-window", MODE_PRIVATE);
    }
    private void updateBudget() {
        if (closing) return;
        android.os.PowerManager power = getSystemService(android.os.PowerManager.class);
        boolean low = getSystemService(android.app.ActivityManager.class).isLowRamDevice()
                || power.isPowerSaveMode() || (Build.VERSION.SDK_INT >= 29 && Heat.warm(power));
        if (low != conserve) {
            conserve = low;
            session.refresh();
        }
    }
    @android.annotation.TargetApi(29)
    private static final class Heat {
        static boolean warm(android.os.PowerManager power) {
            try { return power.getCurrentThermalStatus() >= android.os.PowerManager.THERMAL_STATUS_MODERATE; }
            catch (RuntimeException unavailable) { return false; }
        }
        static Runnable observe(android.os.PowerManager power, Runnable changed) {
            android.os.PowerManager.OnThermalStatusChangedListener listener = status -> changed.run();
            power.addThermalStatusListener(listener);
            return () -> power.removeThermalStatusListener(listener);
        }
    }
    boolean conserve() { return conserve; }
    private final Runnable collapse = () -> {
        showingNotice = false;
        resize();
    };
    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (android.os.PowerManager.ACTION_POWER_SAVE_MODE_CHANGED.equals(i.getAction())) updateBudget();
            else syncScreen();
        }
    };
    private final AppOpsManager.OnOpChangedListener permissions = (operation, pkg) ->
        ui.post(() -> { if (!available()) close(); });
    private PetSession session;
    private WindowManager windows;
    private WindowManager.LayoutParams params;
    private OverlayFrame frame;
    private Button returnButton;
    private boolean registered, showingNotice, closing, parked;

    @Override public IBinder onBind(Intent intent) { return null; }

    private boolean available() {
        return Settings.canDrawOverlays(this);
    }

    private Intent roomIntent() {
        return new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    void openRoom() {
        try { startActivity(roomIntent()); }
        catch (RuntimeException unavailable) { session.message(R.string.floating_failed); }
    }

    private Notification notification() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        NotificationChannel channel = new NotificationChannel(CHANNEL, getString(R.string.floating_channel),
            NotificationManager.IMPORTANCE_LOW);
        channel.setShowBadge(false);
        channel.setSound(null, null);
        manager.createNotificationChannel(channel);
        int flag = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent open = PendingIntent.getActivity(this, 1, roomIntent(), flag);
        PendingIntent stop = PendingIntent.getService(this, 2,
                new Intent(this, PetOverlayService.class).setAction(STOP), flag);
        return new Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_paw)
            .setContentTitle(getString(R.string.floating_title))
            .setContentText(getString(R.string.floating_return))
            .setContentIntent(open).setShowWhen(false).setOngoing(true)
            .setOnlyAlertOnce(true)
            .addAction(new Notification.Action.Builder(null, getString(R.string.floating_close), stop).build())
            .build();
    }

    @Override public int onStartCommand(Intent intent, int flags, int id) {
        boolean resuming = intent == null;
        if (closing || !available() || (resuming ? !preference().getBoolean("active", false)
                : STOP.equals(intent.getAction()))) {
            close();
            return START_NOT_STICKY;
        }
        if (frame != null) return START_STICKY;
        session = PetSession.get(this);
        try {
            startForeground(7, notification());
            show(resuming);
            if (!(resuming ? session.restoreOverlay(this, frame) : session.floatInto(this, frame))) {
                close();
                return START_NOT_STICKY;
            }
            rememberPosition();
            IntentFilter events = new IntentFilter(Intent.ACTION_SCREEN_OFF);
            events.addAction(android.os.PowerManager.ACTION_POWER_SAVE_MODE_CHANGED);
            events.addAction(Intent.ACTION_SCREEN_ON);
            events.addAction(Intent.ACTION_USER_PRESENT);
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, events, RECEIVER_NOT_EXPORTED);
            else registerReceiver(screen, events);
            registered = true;
            getSystemService(AppOpsManager.class).startWatchingMode(
                AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW, getPackageName(), permissions);
            if (Build.VERSION.SDK_INT >= 29) {
                try { stopHeat = Heat.observe(getSystemService(android.os.PowerManager.class), this::updateBudget); }
                catch (RuntimeException ignored) { /* some vendors omit this optional callback */ }
            }
            updateBudget();
            syncScreen();
            return START_STICKY;
        } catch (RuntimeException unavailable) {
            session.message(R.string.floating_failed);
            close();
        }
        return START_NOT_STICKY;
    }

    void syncScreen() {
        if (closing) return;
        boolean off = returnButton!=null || PetSession.screenLocked(this);
        if (off) dismissMenu();
        session.screenOff(this, off);
    }

    void menu(boolean open) {
        if (frame == null) return;
        if (open && (!visible() || returnButton != null || side() != null || PetSession.screenLocked(this))) {
            session.dismissFloatMenu();
            return;
        }
        frame.menu(open);
    }

    boolean dismissMenu() { return frame != null && frame.dismiss(); }

    // At most one new renderer within a minute. Avoid crash loops or ever
    // stealing focus from the foreground application on an unsupported GPU.
    boolean recoverRenderer() {
        dismissMenu();
        long now = android.os.SystemClock.elapsedRealtime();
        if (closing || parked || frame == null || !available() || returnButton != null ||
                (lastRecovery != 0 && now - lastRecovery < 60000)) return false;
        lastRecovery = Math.max(1, now);
        try { return session.restoreOverlay(this, frame); }
        catch (RuntimeException unavailable) { return false; }
    }

    void showReturnButton(){
        if(closing||parked||frame==null||returnButton!=null)return;
        dismissMenu();
        ui.removeCallbacks(collapse);
        showingNotice=false;
        box.restore();
        Button button=new Button(frame.getContext());
        button.setText(R.string.float_retry);
        button.setAllCaps(false);
        button.setPadding(5,2,5,2);
        button.setTextColor(0xff703d25);
        button.setMaxLines(3);
        button.setAutoSizeTextTypeUniformWithConfiguration(9,14,1,android.util.TypedValue.COMPLEX_UNIT_SP);
        float density=frame.getResources().getDisplayMetrics().density;
        android.graphics.drawable.GradientDrawable face=new android.graphics.drawable.GradientDrawable();
        face.setColor(0xfffff4de);
        face.setCornerRadius(16*density);
        face.setStroke(Math.max(1,Math.round(density)),0xffdfa877);
        button.setBackground(face);
        button.setOnClickListener(v->openRoom());
        returnButton=button;
        frame.addView(button,FrameLayout.LayoutParams.MATCH_PARENT,FrameLayout.LayoutParams.MATCH_PARENT);
        resize();
    }

    private void rememberPosition() {
        if (closing || frame == null) return;
        // Persist only at gesture boundaries, never while a finger is moving.
        preference().edit().putBoolean("active", true)
                .putFloat("x",box.relativeX()).putFloat("y",box.relativeY())
                .putBoolean("expanded",box.large()).putString("docked",box.side()).apply();
    }

    // WindowManager positions use physical display coordinates, including in RTL.
    @android.annotation.SuppressLint("RtlHardcoded")
    private void show(boolean resuming) {
        Context window = this;
        if (Build.VERSION.SDK_INT >= 30) {
            Display display = getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
            window = createDisplayContext(display).createWindowContext(TYPE, null);
        }
        windows = window.getSystemService(WindowManager.class);
        params = new WindowManager.LayoutParams(TYPE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE |
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL |
                WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED |
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS |
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.LEFT;
        frame = new OverlayFrame(window, params, this::resize, session::dismissFloatMenu);
        // Another app's keyboard must not resize the pet's viewport.
        params.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING;
        if (Build.VERSION.SDK_INT >= 30) params.setFitInsetsTypes(0);
        fit();
        if (resuming) {
            android.content.SharedPreferences saved = preference();
            box.resumeAt(saved.getFloat("x",.83f),saved.getFloat("y",.61f),
                    saved.getBoolean("expanded",false),saved.getString("docked",null));
        }
        layout();
        windows.addView(frame, params);
        if (Build.VERSION.SDK_INT < 30) frame.post(() -> {
            if (closing) return;
            fit();
            resize();
        });
    }

    @SuppressWarnings("deprecation")
    private void fit() {
        Rect area;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowMetrics metrics = windows.getCurrentWindowMetrics();
            area = new Rect(metrics.getBounds());
            Insets safe = metrics.getWindowInsets().getInsetsIgnoringVisibility(
                WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() |
                WindowInsets.Type.mandatorySystemGestures());
            area.set(area.left + safe.left, area.top + safe.top, area.right - safe.right, area.bottom - safe.bottom);
        } else {
            Point size = new Point();
            windows.getDefaultDisplay().getRealSize(size);
            area = new Rect(0, 0, size.x, size.y);
            WindowInsets safe = frame.getRootWindowInsets();
            if (safe != null) {
                area.set(safe.getStableInsetLeft(), safe.getStableInsetTop(),
                    size.x - safe.getStableInsetRight(), size.y - safe.getStableInsetBottom());
                if (Build.VERSION.SDK_INT >= 28 && safe.getDisplayCutout() != null) {
                    android.view.DisplayCutout cutout = safe.getDisplayCutout();
                    area.set(Math.max(area.left, cutout.getSafeInsetLeft()),
                        Math.max(area.top, cutout.getSafeInsetTop()),
                        Math.min(area.right, size.x - cutout.getSafeInsetRight()),
                        Math.min(area.bottom, size.y - cutout.getSafeInsetBottom()));
                }
                if (Build.VERSION.SDK_INT >= 29) {
                    Insets swipe = safe.getMandatorySystemGestureInsets();
                    area.set(Math.max(area.left, swipe.left), Math.max(area.top, swipe.top),
                        Math.min(area.right, size.x - swipe.right), Math.min(area.bottom, size.y - swipe.bottom));
                }
            }
        }
        box.fit(area.left, area.top, area.right, area.bottom,
                frame.getResources().getDisplayMetrics().density, PetSession.tablet(frame.getContext()));
    }

    private void layout() {
        OverlayGeometry.Box bounds = box.bounds(showingNotice);
        params.x = bounds.x;
        params.y = bounds.y;
        params.width = bounds.width;
        params.height = bounds.height;
        if(returnButton!=null){
            float density=frame.getResources().getDisplayMetrics().density;
            params.width=Math.min(params.width,Math.round(118*density));
            params.height=Math.min(params.height,Math.round(58*density));
        }
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        if (!available()) { close(); return; }
        if (frame == null || closing) return;
        dismissMenu();
        fit();
        resize();
        session.refresh();
    }

    void park() {
        dismissMenu();
        cancelLayout();
        ui.removeCallbacks(collapse);
        showingNotice=false;
        box.end(false);
        parked=true;
        if(returnButton!=null){
            frame.removeView(returnButton);
            returnButton=null;
        }
        if(frame!=null)frame.setVisibility(android.view.View.GONE);
    }

    FrameLayout unpark() {
        if(closing || frame==null || !available()) { close(); return null; }
        try {
            fit();
            layout();
            parked=false;
            windows.updateViewLayout(frame,params);
            frame.setVisibility(android.view.View.VISIBLE);
            return frame;
        } catch(RuntimeException lost) { close(); return null; }
    }

    private void cancelLayout() {
        if (layoutQueued && frame != null) frame.removeCallbacks(place);
        layoutQueued = false;
    }
    private void resize() {
        cancelLayout();
        if (closing || frame == null || parked) return;
        layout();
        try { windows.updateViewLayout(frame, params); }
        catch (RuntimeException permissionLost) { close(); }
    }

    String side() { return box.side(); }
    boolean visible(){
        return !closing && !parked && frame!=null && frame.isShown() &&
                frame.getWindowVisibility()==android.view.View.VISIBLE;
    }
    void beginDrag() { box.start(); }
    void beginDragAt(float x) { box.start(x); }
    void dragBy(float dx, float dy) {
        String was = box.pending();
        // The deltas are relative to the start of the gesture. Update the
        // hit test immediately and submit the latest position once per vsync.
        if (box.drag(dx,dy) && !layoutQueued && frame != null && !parked && !closing) {
            layoutQueued = true;
            frame.postOnAnimation(place);
        }
        if (!java.util.Objects.equals(was, box.pending())) session.refresh();
    }
    boolean large() { return box.large(); }
    boolean atEdge() { return box.pending() != null; }
    void toggleSize() {
        if (side() != null || closing) return;
        dismissMenu();
        box.toggleSize();
        resize();
        rememberPosition();
        session.refresh();
    }

    void endDrag(boolean snap) {
        dismissMenu();
        box.end(snap);
        resize();
        rememberPosition();
        session.refresh();
    }

    void undock() {
        if (side() == null) return;
        ui.removeCallbacks(collapse);
        showingNotice = false;
        box.restore();
        resize();
        rememberPosition();
        session.refresh();
    }

    void notice() {
        if (side() == null) return;
        showingNotice = true;
        resize();
        ui.removeCallbacks(collapse);
        ui.postDelayed(collapse, 5600);
    }

    void close() {
        if (closing) return;
        closing = true;
        if (frame != null) frame.menu(false);
        preference().edit().remove("active").apply();
        cancelLayout();
        CompanionSignals.synchronize();
        stopSelf();
    }

    @Override public void onDestroy() {
        closing = true;
        if (frame != null) frame.menu(false);
        cancelLayout();
        ui.removeCallbacksAndMessages(null);
        if (stopHeat != null) {
            try { stopHeat.run(); } catch (RuntimeException ignored) { /* already detached */ }
            stopHeat = null;
        }
        if (registered) {
            unregisterReceiver(screen);
            getSystemService(AppOpsManager.class).stopWatchingMode(permissions);
        }
        if (session != null) session.stopFloating(this);
        if (frame != null && frame.isAttachedToWindow()) windows.removeViewImmediate(frame);
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
