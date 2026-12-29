package com.qpet.mobile;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.os.Build;
import android.os.Handler;
import android.webkit.WebView;
import java.util.List;

/** Main-thread handoff for the one shared WebView and its Web Audio graph. */
final class AudioHandoff {
    // Allow the 170 ms renderer ramp and a few device buffers to drain.
    // Background work, sensors and rendering are parked immediately.
    static final long FADE_MS = 240;
    private final Context app;
    private final Handler ui;
    private final Runnable changed;
    private WebView pending;
    private AudioManager audio;
    private Runnable removeListener;
    private boolean registered, unplugged, calling;
    private final Runnable finish = () -> {
        WebView target = pending;
        pending = null;
        if (target != null) target.onPause();
    };
    private final BroadcastReceiver noisy = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (!registered || !AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) return;
            unplugged = true;
            changed.run();
        }
    };

    AudioHandoff(Context app, Handler ui, Runnable changed) {
        this.app = app;
        this.ui = ui;
        this.changed = changed;
    }
    boolean interrupted() { return calling || unplugged; }

    void pause(WebView view) {
        if (pending == view) return;
        cancel();
        pending = view;
        ui.postDelayed(finish, FADE_MS);
    }
    private void cancel() {
        ui.removeCallbacks(finish);
        pending = null;
    }
    void resume(WebView view) {
        cancel();
        if (!registered) {
            IntentFilter filter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
            try {
                if (Build.VERSION.SDK_INT >= 33)
                    app.registerReceiver(noisy,filter,Context.RECEIVER_NOT_EXPORTED);
                else app.registerReceiver(noisy,filter);
                registered = true;
            } catch (RuntimeException ignored) { /* Device route events are optional. */ }
        }
        // Observe communication mode only. Never request focus or read calls,
        // microphone input, numbers, media titles or another app's identity.
        if (audio == null) {
            try {
                audio = app.getSystemService(AudioManager.class);
                if (audio != null) {
                    if (Build.VERSION.SDK_INT >= 31)
                        removeListener = ModeEvents.watch(audio, ui, this::updateMode);
                    else {
                        AudioManager.AudioPlaybackCallback listener = new AudioManager.AudioPlaybackCallback() {
                            @Override public void onPlaybackConfigChanged(List<AudioPlaybackConfiguration> ignored) {
                                updateMode();
                            }
                        };
                        audio.registerAudioPlaybackCallback(listener,ui);
                        removeListener = () -> audio.unregisterAudioPlaybackCallback(listener);
                    }
                }
            } catch (RuntimeException ignored) { /* Check again on resume. */ }
        }
        calling = inCall();
        view.onResume();
    }
    private boolean inCall() {
        try { return audio != null && audio.getMode() > AudioManager.MODE_NORMAL; }
        catch (RuntimeException ignored) { return false; }
    }
    private void updateMode() {
        if (audio == null) return;
        boolean next = inCall();
        if (calling == next) return;
        calling = next;
        changed.run();
    }
    // A route change alone must never play the score over the loudspeaker.
    // Wait for a real touch in the game and still respect all sound settings.
    void touch() {
        if (calling) updateMode();
        if (!unplugged || inCall()) return;
        unplugged = false;
        changed.run();
    }
    void close() {
        cancel();
        if (registered) {
            try { app.unregisterReceiver(noisy); } catch (RuntimeException ignored) {}
        }
        if (removeListener != null) {
            try { removeListener.run(); } catch (RuntimeException ignored) {}
        }
        registered = unplugged = calling = false;
        removeListener = null;
        audio = null;
    }
    @android.annotation.TargetApi(31)
    private static final class ModeEvents {
        static Runnable watch(AudioManager audio, Handler ui, Runnable changed) {
            AudioManager.OnModeChangedListener listener = mode -> changed.run();
            audio.addOnModeChangedListener(ui::post,listener);
            return () -> audio.removeOnModeChangedListener(listener);
        }
    }
}
