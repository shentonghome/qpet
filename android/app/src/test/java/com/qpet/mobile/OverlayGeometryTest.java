package com.qpet.mobile;

import static org.junit.Assert.*;
import org.junit.Test;

public final class OverlayGeometryTest {
    @Test public void edgesAndRemindersRespectInsetsAndRotation() {
        for (float density : new float[]{1, 1.5f, 2.625f, 3}) {
            String[] edges = {"left", "right"};
            int[] dx = {-2500, 2500, 0, 0};
            int[] dy = {0, 0, -2500, 2500};
            for (int i=0; i<2; ++i) {
                OverlayGeometry g = new OverlayGeometry();
                g.fit(33, 57, 2048, 1910, density, true);
                g.start();
                assertTrue(g.drag(dx[i], dy[i]));
                g.end(true);
                assertEquals(edges[i], g.side());
                OverlayGeometry.Box tab = g.bounds(false);
                assertEquals(Math.round(density * 43), tab.width);
                assertEquals(Math.round(density * 62), tab.height);
                assertEquals(Math.round(density * 216), g.bounds(true).width);
                assertEquals(tab.x, g.bounds(false).x);
                assertEquals(tab.y, g.bounds(false).y);
                g.fit(15, 48, 1830, 2344, density, true);
                OverlayGeometry.Box rotated = g.bounds(false);
                assertEquals(i == 0 ? 15 : 1830 - rotated.width, rotated.x);
                g.restore();
                assertNull(g.side());
                OverlayGeometry.Box full = g.bounds(false);
                assertEquals(Math.round(density * 168), full.width);
                assertEquals(Math.round(density * 224), full.height);
                assertTrue(full.x >= 15 && full.y >= 48 &&
                        full.x + full.width <= 1830 && full.y + full.height <= 2344);
            }
        }
    }

    @Test public void onlyDeliberateDragsSnap() {
        OverlayGeometry g = new OverlayGeometry();
        g.fit(5, 2, 1300, 950, 2, false);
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
        assertNull(g.side());
        for (float dy : new float[]{-1600,1600}) {
            g.start();
            g.drag(-25,dy);
            g.end(true);
            assertNull(g.side());
        }
        g.start();
        g.drag(-24,0);
        assertNull(g.pending());
        g.drag(-56,0);
        assertEquals("left",g.pending());
        g.drag(-12,0);
        assertNull(g.pending());
        g.end(true);
        assertNull(g.side());
        g.start();
        g.drag(-56,0);
        g.end(true);
        assertEquals("left", g.side());
    }

    @Test public void defaultsMatchDisplayAndPreserveFractions() {
        OverlayGeometry g = new OverlayGeometry();
        g.fit(11,22,731,1622,2,false);
        OverlayGeometry.Box before=g.bounds(false);
        assertEquals(176,before.width);
        assertEquals(224,before.height);
        g.toggleSize();
        assertEquals(296,g.bounds(false).width);
        assertEquals(384,g.bounds(false).height);
        g.fit(11,22,1611,1222,2,true);
        assertEquals(510,g.bounds(false).width);
        assertEquals(684,g.bounds(false).height);
        g.toggleSize();
        OverlayGeometry.Box after=g.bounds(false);
        assertEquals((before.x-11f)/(720-before.width),(after.x-11f)/(1600-after.width),.005);
        assertEquals((before.y-22f)/(1600-before.height),(after.y-22f)/(1200-after.height),.005);
    }

    @Test public void restoringAcrossRotationsKeepsAnEdgeTabAndBoundsTheSurface() {
        OverlayGeometry g=new OverlayGeometry();
        g.fit(12,26,789,1880,2.65f,false);
        g.resumeAt(.29f,.8f,true,"right");
        assertEquals("right",g.side());
        assertTrue(g.large());
        assertEquals(789,g.bounds(false).x+g.bounds(false).width);
        OverlayGeometry next=new OverlayGeometry();
        next.fit(56,3,1833,760,2.45f,false);
        next.resumeAt(g.relativeX(),g.relativeY(),g.large(),g.side());
        assertEquals("right",next.side());
        assertEquals(.8f,next.relativeY(),.005);
        assertEquals(1833,next.bounds(false).x+next.bounds(false).width);
        next.resumeAt(-10,10,false,"top");
        assertNull(next.side());
        assertEquals(56,next.bounds(false).x);
        assertEquals(760,next.bounds(false).height+next.bounds(false).y);
    }

    @Test public void cancelledDragsAndResizesAlwaysShowTheWholePet() {
        for(boolean tablet:new boolean[]{false,true})for(float density:new float[]{1,2.25f,3.5f}){
            OverlayGeometry g=new OverlayGeometry();
            for(int dx:new int[]{-2400,2400}){
                g.fit(25,80,1023,1805,density,tablet);
                g.start();
                assertTrue(g.drag(dx,180));
                g.end(false);
                assertNull(g.side());
                for(int i=0;i<2;i++){
                    OverlayGeometry.Box b=g.bounds(false);
                    assertTrue(b.x>=25&&b.x+b.width<=1023&&b.y>=80&&b.y+b.height<=1805);
                    g.toggleSize();
                }
                g.start();
                g.drag(dx,0);
                g.fit(65,50,1800,917,density,tablet);
                OverlayGeometry.Box next=g.bounds(false);
                assertTrue(next.x>=65&&next.x+next.width<=1800&&next.y>=50&&next.y+next.height<=917);
            }
        }
    }
}
