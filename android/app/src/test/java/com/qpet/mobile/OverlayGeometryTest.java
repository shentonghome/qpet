package com.qpet.mobile;

import static org.junit.Assert.*;
import org.junit.Test;

public final class OverlayGeometryTest {
    @Test public void edgesAndRemindersRespectInsetsAndRotation() {
        for (float density : new float[]{1, 1.5f, 2.625f, 3}) {
            String[] edges = {"left", "right", "top", "bottom"};
            int[] dx = {-2500, 2500, 0, 0};
            int[] dy = {0, 0, -2500, 2500};
            for (int i=0; i<4; ++i) {
                OverlayGeometry g = new OverlayGeometry();
                g.fit(33, 57, 2048, 1910, density);
                g.start();
                assertTrue(g.drag(dx[i], dy[i]));
                g.end(true);
                assertEquals(edges[i], g.side());
                OverlayGeometry.Box tab = g.bounds(false);
                assertEquals(Math.round(density * (i < 2 ? 43 : 62)), tab.width);
                assertEquals(Math.round(density * (i < 2 ? 62 : 43)), tab.height);
                assertEquals(Math.round(density * 216), g.bounds(true).width);
                assertEquals(tab.x, g.bounds(false).x);
                assertEquals(tab.y, g.bounds(false).y);
                g.fit(15, 48, 1830, 2344, density);
                OverlayGeometry.Box rotated = g.bounds(false);
                assertEquals(i == 0 ? 15 : i == 1 ? 1830 - rotated.width :
                    i == 2 ? 48 : 2344 - rotated.height, i < 2 ? rotated.x : rotated.y);
                g.restore();
                assertNull(g.side());
                OverlayGeometry.Box full = g.bounds(false);
                assertEquals(Math.round(density * 255), full.width);
                assertEquals(Math.round(density * 342), full.height);
                assertTrue(full.x >= 15 && full.y >= 48 &&
                        full.x + full.width <= 1830 && full.y + full.height <= 2344);
            }
        }
    }

    @Test public void onlyDeliberateDragsSnap() {
        OverlayGeometry g = new OverlayGeometry();
        g.fit(5, 2, 1300, 950, 2);
        g.start();
        assertFalse(g.drag(Float.NaN, 0));
        assertFalse(g.drag(2, 2));
        assertTrue(g.drag(-2000, 0));
        g.end(false);
        assertNull(g.side());
        g.start();
        g.end(true);
        assertNull(g.side());
        g.start();
        assertTrue(g.drag(13, 0));
        g.end(true);
        assertNull(g.side());
        g.start();
        assertTrue(g.drag(-4, 0));
        g.end(true);
        assertEquals("left", g.side());
    }
}
