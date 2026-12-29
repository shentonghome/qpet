package com.qpet.mobile;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import java.time.Duration;
import org.junit.After;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.LooperMode;

@RunWith(RobolectricTestRunner.class)
@Config(sdk={26,35})
@LooperMode(LooperMode.Mode.PAUSED)
public final class AudioHandoffTest {
    private final Context app = RuntimeEnvironment.getApplication();
    private int updates;
    private final AudioHandoff audio = new AudioHandoff(app,new Handler(Looper.getMainLooper()),()->updates++);
    private static final class Surface extends WebView {
        int pauses, resumes;
        Surface(Context context) { super(context); }
        @Override public void onPause() { pauses++; }
        @Override public void onResume() { resumes++; }
    }
    private void advance(long ms) { shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms)); }
    @After public void release() { audio.close(); }

    @Test public void rampFinishesOnceUnlessTheSameViewWasReattached() {
        Surface view=new Surface(app);
        audio.resume(view);
        audio.pause(view);
        advance(100);
        audio.pause(view);
        advance(AudioHandoff.FADE_MS-101);
        assertEquals(0,view.pauses);
        advance(2);
        assertEquals(1,view.pauses);
        for(int i=0;i<30;i++){
            audio.resume(view);
            audio.pause(view);
            advance(90);
        }
        audio.resume(view);
        advance(500);
        assertEquals(1,view.pauses);
        assertEquals(32,view.resumes);
        audio.pause(view);
        audio.close();
        advance(500);
        assertEquals(1,view.pauses);
    }

    @Test public void unplugWaitsForTouchAndCallBlocksTheSpeaker() {
        Surface view=new Surface(app);
        AudioManager manager=app.getSystemService(AudioManager.class);
        audio.resume(view);
        assertFalse(audio.interrupted());
        app.sendBroadcast(new Intent(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
        advance(5);
        assertTrue(audio.interrupted());
        audio.pause(view);
        advance(500);
        audio.resume(view);
        assertTrue(audio.interrupted());
        manager.setMode(AudioManager.MODE_IN_COMMUNICATION);
        audio.resume(view);
        audio.touch();
        assertTrue(audio.interrupted());
        manager.setMode(AudioManager.MODE_NORMAL);
        audio.resume(view);
        assertTrue(audio.interrupted());
        audio.touch();
        assertFalse(audio.interrupted());
        manager.setMode(AudioManager.MODE_RINGTONE);
        audio.resume(view);
        assertTrue(audio.interrupted());
        manager.setMode(AudioManager.MODE_NORMAL);
        audio.resume(view);
        assertFalse(audio.interrupted());
        assertTrue(updates>=2);
        audio.close();
        app.sendBroadcast(new Intent(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
        advance(5);
        assertFalse(audio.interrupted());
    }

    @Test @Config(sdk=35)
    public void liveCommunicationModeChangesWithoutRemountingTheView() {
        AudioManager manager=app.getSystemService(AudioManager.class);
        audio.resume(new Surface(app));
        manager.setMode(AudioManager.MODE_IN_COMMUNICATION);
        advance(15);
        assertTrue(audio.interrupted());
        manager.setMode(AudioManager.MODE_NORMAL);
        advance(15);
        assertFalse(audio.interrupted());
        assertEquals(2,updates);
    }
}
