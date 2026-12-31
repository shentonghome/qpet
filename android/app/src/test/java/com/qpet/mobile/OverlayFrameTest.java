package com.qpet.mobile;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.WindowManager.LayoutParams;
import java.time.Duration;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowSettings;

@RunWith(RobolectricTestRunner.class)
@Config(sdk={26,35}, qualifiers="sw390dp-w390dp-h825dp")
public final class OverlayFrameTest {
    @Test @Config(sdk=35)
    public void rotationOnlyInsetsControlsAndTheKeyboardStillResizesTheGame() throws Exception {
        try (var owner = Robolectric.buildActivity(MainActivity.class).setup()) {
            android.view.ViewGroup content = owner.get().findViewById(android.R.id.content);
            android.view.View room = content.getChildAt(0);
            PetSession.Host host = PetSession.get(owner.get()).new Host();
            assertEquals(LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS,
                    owner.get().getWindow().getAttributes().layoutInDisplayCutoutMode);
            // With gestures hidden, opening/closing the IME changes no safe
            // edge at all. The settings sheet still needs both transitions.
            for(int[] sample:new int[][]{{45,0,0,22,0},{0,0,53,26,181},{0,44,0,23,0},
                    {0,0,0,0,0},{0,0,0,0,181},{0,0,0,0,244},{0,0,0,0,0}}) {
                var window = new android.view.WindowInsets.Builder()
                        .setInsets(android.view.WindowInsets.Type.displayCutout(),
                                android.graphics.Insets.of(sample[0],sample[1],sample[2],0))
                        .setInsets(android.view.WindowInsets.Type.mandatorySystemGestures(),
                                android.graphics.Insets.of(0,0,0,sample[3]))
                        .setInsets(android.view.WindowInsets.Type.ime(),
                                android.graphics.Insets.of(0,0,0,sample[4])).build();
                room.dispatchApplyWindowInsets(window);
                assertEquals(0,room.getPaddingLeft());
                assertEquals(0,room.getPaddingTop());
                assertEquals(0,room.getPaddingRight());
                assertEquals(sample[4],room.getPaddingBottom());
                var surface = new JSONObject(host.environment());
                assertEquals(sample[4]>0,surface.getBoolean("keyboardVisible"));
                var safe = surface.getJSONArray("controlsInsets");
                assertEquals(sample[1],safe.getInt(0));
                assertEquals(sample[2],safe.getInt(1));
                assertEquals(Math.max(0,sample[3]-sample[4]),safe.getInt(2));
                assertEquals(sample[0],safe.getInt(3));
            }
        }
    }

    @Test @Config(sdk=29) @SuppressWarnings("deprecation")
    public void olderGestureNavigationKeepsFullBleedAndReservesHomeSwipeForButtons() {
        try (var owner = Robolectric.buildActivity(MainActivity.class).setup()) {
            android.view.ViewGroup content = owner.get().findViewById(android.R.id.content);
            android.view.View room = content.getChildAt(0);
            assertEquals(LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES,
                    owner.get().getWindow().getAttributes().layoutInDisplayCutoutMode);
            for (int bottom:new int[]{32,420,0}) {
                var window = new android.view.WindowInsets.Builder()
                        .setSystemWindowInsets(android.graphics.Insets.of(0,0,0,bottom))
                        .setStableInsets(android.graphics.Insets.of(0,0,0,32))
                        .setMandatorySystemGestureInsets(android.graphics.Insets.of(0,0,0,40)).build();
                room.dispatchApplyWindowInsets(window);
                assertEquals(bottom==420?420:0,room.getPaddingBottom());
                assertEquals(bottom==420,owner.get().keyboardVisible);
                assertEquals(bottom==420?"[0,0,0,0]":"[0,0,40,0]",owner.get().controlsInsets);
            }
        }
    }

    @Test public void menuWatchesOutsideWithoutExpandingOrConsumingIt() {
        try (var activity = Robolectric.buildActivity(Activity.class).setup()) {
            LayoutParams p = new LayoutParams();
            p.width=88;
            p.height=112;
            final int idle = p.flags = LayoutParams.FLAG_HARDWARE_ACCELERATED |
                    LayoutParams.FLAG_NOT_TOUCH_MODAL | LayoutParams.FLAG_NOT_FOCUSABLE;
            int[] calls = new int[2];
            OverlayFrame frame = new OverlayFrame(activity.get(),p,()->calls[0]++,()->calls[1]++);
            activity.get().setContentView(frame);
            shadowOf(Looper.getMainLooper()).idle();
            frame.menu(true);
            frame.menu(true);
            assertEquals(1,calls[0]);
            assertEquals(88,p.width);
            assertEquals(112,p.height);
            assertEquals(0,p.flags & LayoutParams.FLAG_NOT_FOCUSABLE);
            assertTrue((p.flags & LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH)!=0);
            assertTrue((p.flags & LayoutParams.FLAG_NOT_TOUCH_MODAL)!=0);
            assertTrue((p.flags & LayoutParams.FLAG_ALT_FOCUSABLE_IM)!=0);
            MotionEvent outside = MotionEvent.obtain(0,0,MotionEvent.ACTION_OUTSIDE,0,0,0);
            assertFalse(frame.dispatchTouchEvent(outside));
            assertFalse(frame.dispatchTouchEvent(outside));
            outside.recycle();
            assertEquals(idle,p.flags);
            assertArrayEquals(new int[]{2,1},calls);
            for(int code:new int[]{KeyEvent.KEYCODE_BACK, KeyEvent.KEYCODE_ESCAPE}) {
                frame.menu(true);
                assertTrue(frame.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN,code)));
                assertTrue(frame.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_UP,code)));
                assertEquals(idle,p.flags);
            }
            frame.menu(true);
            frame.onWindowFocusChanged(false);
            assertEquals(idle,p.flags);
            frame.menu(true);
            shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(6));
            assertEquals(idle,p.flags);
            assertArrayEquals(new int[]{10,5},calls);
            assertFalse(frame.dismiss());
            frame.menu(true);
            frame.menu(false);
            shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(6));
            assertArrayEquals(new int[]{12,5},calls);
        }
    }

    @Test public void consentConnectionAndOverlayGrantAreIndependent() throws Exception {
        CompanionApp app=(CompanionApp)RuntimeEnvironment.getApplication();
        PetSession.Host host=app.session.new Host();
        ShadowSettings.setCanDrawOverlays(false);
        CompanionSignals.allow(app,true);
        app.session.refresh();
        JSONObject config = new JSONObject(host.environment());
        assertTrue(config.getBoolean("signalsEnabled"));
        assertFalse(config.getBoolean("overlayGranted"));
        assertFalse(config.getBoolean("signalsConnected"));
        assertFalse(config.getBoolean("signals"));
        ShadowSettings.setCanDrawOverlays(true);
        var service=Robolectric.buildService(CompanionSignals.class).create();
        service.get().onServiceConnected();
        config=new JSONObject(host.environment());
        assertTrue(config.getBoolean("overlayGranted"));
        assertTrue(config.getBoolean("signalsConnected"));
        assertTrue(config.getBoolean("signals"));
        assertFalse(config.getBoolean("floating"));
        assertFalse(app.session.listeningWindow());
        service.destroy();
        config=new JSONObject(host.environment());
        assertTrue(config.getBoolean("signalsEnabled"));
        assertFalse(config.getBoolean("signalsConnected"));
        assertFalse(config.getBoolean("signals"));
        CompanionSignals.allow(app,false);
    }
}
