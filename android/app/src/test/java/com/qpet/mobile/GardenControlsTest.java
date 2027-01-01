package com.qpet.mobile;

import static org.junit.Assert.*;
import android.graphics.Insets;
import android.graphics.Rect;
import android.os.Build;
import android.view.DisplayCutout;
import android.view.HapticFeedbackConstants;
import android.view.WindowInsets;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk={26,35})
public final class GardenControlsTest {
    @Test public void finiteTouchEventsAndAQuickSweepNeverCatchUpAfterALateFrame() {
        for (String cue : new String[]{"plant","water","harvest","root","berry","flower","finish","craft"})
            assertTrue(GardenHaptics.accepts(cue));
        for (String event : new String[]{"stroke","grain","ear","chin","belly","pat","rump","paw",
                "nuzzle","purr","snap","lightPlace","heavyPlace","menu","bite"}) {
            for (String prefix : new String[]{"", "soft.", "firm."}) {
                assertTrue(GardenHaptics.accepts(prefix+event));
                assertEquals(event, GardenHaptics.cue(prefix+event));
            }
        }
        assertFalse(GardenHaptics.accepts("soft.firm.pat"));
        assertFalse(GardenHaptics.accepts("firm.repeat"));
        assertTrue(GardenHaptics.strength("soft.stroke") < GardenHaptics.strength("stroke"));
        assertTrue(GardenHaptics.strength("firm.pat") > GardenHaptics.strength("pat"));
        GardenHaptics tap = new GardenHaptics();
        assertFalse(tap.allow(null, 0, 0));
        assertFalse(tap.allow("repeat", 0, 0));
        assertTrue(tap.allow("plant", 0, 0));
        for(int i=1;i<44;i++)assertFalse(tap.allow("berry", i, i));
        assertTrue(tap.allow("finish", 55, 55));
        assertFalse(tap.allow("harvest", 80, 200));
        assertTrue(tap.allow("harvest", 204, 210));
        assertNotEquals(GardenHaptics.fallback("plant"),GardenHaptics.fallback("root"));
        if(Build.VERSION.SDK_INT>=34)
            assertEquals(HapticFeedbackConstants.SEGMENT_FREQUENT_TICK,GardenHaptics.fallback("flower"));
    }

    @Test @Config(sdk=35)
    public void cutoutCoordinatesAllowFreeCornersButRespectVisibleBars() {
        DisplayCutout top = new DisplayCutout(Insets.of(0,68,0,0),null,new Rect(370,0,410,68),null,null);
        var window = new WindowInsets.Builder().setDisplayCutout(top)
                .setInsets(WindowInsets.Type.mandatorySystemGestures(),Insets.of(0,68,0,34)).build();
        Rect portrait = new Rect(0,68,0,34);
        assertEquals("[0,0,0,370,410]",MainActivity.topButtonGuards(window,portrait,2));
        var visible = new WindowInsets.Builder(window)
                .setInsets(WindowInsets.Type.statusBars(),Insets.of(0,88,0,0)).build();
        assertEquals("[88,0,0,370,410]",MainActivity.topButtonGuards(visible,portrait,2));
        DisplayCutout left = new DisplayCutout(Insets.of(68,0,0,0),new Rect(0,370,68,410),null,null,null);
        var side = new WindowInsets.Builder().setDisplayCutout(left).build();
        assertEquals("[0,0,0,0,0]",MainActivity.topButtonGuards(side,new Rect(68,0,0,34),2));
    }
}
