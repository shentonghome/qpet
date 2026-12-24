package com.qpet.mobile;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The singleTask activity owns the room. Floating starts only from this visible activity. */
public final class MainActivity extends Activity {
    private FrameLayout room;
    private PetSession session;
    private WeatherLocation weather;
    private boolean resumed;
    private boolean awaitingPermission;
    private int fileRequest;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        room = new FrameLayout(this);
        room.setBackgroundColor(Color.rgb(255, 251, 242));
        setContentView(room);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            room.setOnApplyWindowInsetsListener((v, window) -> {
                Insets safe = window.getInsets(WindowInsets.Type.systemBars() |
                        WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        session = PetSession.get(this);
        weather = new WeatherLocation(this);
        awaitingPermission = saved != null && saved.getBoolean("awaitingPermission");
        fileRequest = saved == null ? 0 : saved.getInt("fileRequest");
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        out.putBoolean("awaitingPermission", awaitingPermission);
        out.putInt("fileRequest", fileRequest);
        super.onSaveInstanceState(out);
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        session.enter(this, room);
        weather.resume();
        if (awaitingPermission) {
            awaitingPermission = false;
            if (Settings.canDrawOverlays(this)) requestFloating();
            else session.message(R.string.permission_denied);
        }
    }

    @Override protected void onPause() {
        resumed = false;
        weather.pause();
        session.pause(this);
        super.onPause();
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
        if (resumed) session.enter(this, room);
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        handleBack();
    }

    private void handleBack() {
        if (!session.back()) moveTaskToBack(true);
    }

    void locateWeather(int id) { weather.request(id); }

    @Override public void onRequestPermissionsResult(int id, String[] permissions, int[] result) {
        super.onRequestPermissionsResult(id,permissions,result);
        if (id==WeatherLocation.PERMISSION) weather.permissionResult();
    }

    boolean isVisible() {
        return resumed && !isFinishing() && !isDestroyed();
    }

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
        if (!isVisible() || awaitingPermission || !session.ready()) return;
        try {
            if (Settings.canDrawOverlays(this)) {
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
