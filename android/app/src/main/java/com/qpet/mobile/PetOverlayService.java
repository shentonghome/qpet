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

/** A pet overlay exists only after a visible user action. It never restarts itself. */
public final class PetOverlayService extends Service {
    private static final String CHANNEL = "pet-window";
    private static final String STOP = "com.qpet.mobile.CLOSE_OVERLAY";
    private static final int TYPE = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final OverlayGeometry box = new OverlayGeometry();
    private final Runnable collapse = () -> {
        showingNotice = false;
        resize();
    };
    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            syncScreen();
        }
    };
    private final AppOpsManager.OnOpChangedListener permissions = (operation, pkg) ->
        ui.post(() -> { if (!available()) close(); });
    private PetSession session;
    private WindowManager windows;
    private WindowManager.LayoutParams params;
    private FrameLayout frame;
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
        if (intent == null || STOP.equals(intent.getAction()) || !available()) {
            close();
            return START_NOT_STICKY;
        }
        if (frame != null) return START_NOT_STICKY;
        session = PetSession.get(this);
        try {
            startForeground(7, notification());
            show();
            if (!session.floatInto(this, frame)) {
                close();
                return START_NOT_STICKY;
            }
            IntentFilter events = new IntentFilter(Intent.ACTION_SCREEN_OFF);
            events.addAction(Intent.ACTION_SCREEN_ON);
            events.addAction(Intent.ACTION_USER_PRESENT);
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, events, RECEIVER_NOT_EXPORTED);
            else registerReceiver(screen, events);
            registered = true;
            getSystemService(AppOpsManager.class).startWatchingMode(
                AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW, getPackageName(), permissions);
            syncScreen();
        } catch (RuntimeException unavailable) {
            session.message(R.string.floating_failed);
            close();
        }
        return START_NOT_STICKY;
    }

    void syncScreen() {
        if (closing) return;
        session.screenOff(this, returnButton!=null||PetSession.screenLocked(this));
    }

    void showReturnButton(){
        if(closing||parked||frame==null||returnButton!=null)return;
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

    // WindowManager positions use physical display coordinates, including in RTL.
    @android.annotation.SuppressLint("RtlHardcoded")
    private void show() {
        Context window = this;
        if (Build.VERSION.SDK_INT >= 30) {
            Display display = getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
            window = createDisplayContext(display).createWindowContext(TYPE, null);
        }
        windows = window.getSystemService(WindowManager.class);
        frame = new FrameLayout(window);
        params = new WindowManager.LayoutParams(TYPE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE |
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL |
                WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED |
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS |
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.LEFT;
        // Another app's keyboard must not resize the pet's viewport.
        params.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING;
        if (Build.VERSION.SDK_INT >= 30) params.setFitInsetsTypes(0);
        fit();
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
                WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            area.set(area.left + safe.left, area.top + safe.top, area.right - safe.right, area.bottom - safe.bottom);
        } else {
            Point size = new Point();
            windows.getDefaultDisplay().getRealSize(size);
            area = new Rect(0, 0, size.x, size.y);
            WindowInsets safe = frame.getRootWindowInsets();
            if (safe != null) area.set(safe.getStableInsetLeft(), safe.getStableInsetTop(),
                size.x - safe.getStableInsetRight(), size.y - safe.getStableInsetBottom());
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
        fit();
        resize();
        session.refresh();
    }

    void park() {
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

    private void resize() {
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
        if (box.drag(dx,dy)) resize();
        if (!java.util.Objects.equals(was, box.pending())) session.refresh();
    }
    boolean large() { return box.large(); }
    boolean atEdge() { return box.pending() != null; }
    void toggleSize() {
        if (side() != null || closing) return;
        box.toggleSize();
        resize();
        session.refresh();
    }

    void endDrag(boolean snap) {
        box.end(snap);
        resize();
        session.refresh();
    }

    void undock() {
        if (side() == null) return;
        ui.removeCallbacks(collapse);
        showingNotice = false;
        box.restore();
        resize();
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
        closing = true;
        CompanionSignals.synchronize();
        stopSelf();
    }

    @Override public void onDestroy() {
        closing = true;
        ui.removeCallbacksAndMessages(null);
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
