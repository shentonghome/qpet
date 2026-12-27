package com.qpet.mobile;

/** Coordinates are physical pixels. Gesture deltas and the renderer's tab sizes are dp. */
final class OverlayGeometry {
    private float density;
    private int left, top, right, bottom;
    private int x, y, width, height, startX, startY;
    private boolean dragging, moved, large, tablet;
    private float finger;
    private String pending;
    private String side;

    static final class Box {
        final int x, y, width, height;
        Box(int x, int y, int width, int height) {
            this.x = x;
            this.y = y;
            this.width = width;
            this.height = height;
        }
    }

    private int dp(int value) { return Math.max(1, Math.round(value * density)); }
    private static int bound(int value, int min, int max) { return Math.max(min, Math.min(value, max)); }
    String side() { return side; }

    boolean large() { return large; }
    String pending() { return pending; }
    // The hit area always matches the current visible surface. Resizing and
    // reminders must not replace the full pet's relative position.
    void toggleSize() {
        large = !large;
        fit(left, top, right, bottom, density, tablet);
    }

    void fit(int l, int t, int r, int b, float scale, boolean tablet) {
        this.tablet = tablet;
        boolean first = density == 0;
        float fx = first ? .83f : (float) (x-left) / Math.max(1, right-left-width);
        float fy = first ? .61f : (float) (y-top) / Math.max(1, bottom-top-height);
        left=l;
        top=t;
        right=Math.max(l+1, r);
        bottom=Math.max(t+1, b);
        density=scale;
        width=Math.min(right-left, dp(tablet ? (large ? 255 : 168) : (large ? 148 : 88)));
        height=Math.min(bottom-top, dp(tablet ? (large ? 342 : 224) : (large ? 192 : 112)));
        x=bound(left+Math.round(fx*(right-left-width)), left, right-width);
        y=bound(top+Math.round(fy*(bottom-top-height)), top, bottom-height);
        align();
        dragging=false;
        pending=null;
    }

    float relativeX() { return (float) (x-left)/Math.max(1,right-left-width); }
    float relativeY() { return (float) (y-top)/Math.max(1,bottom-top-height); }

    // Restoring an edge tab must not unexpectedly place the full animal over
    // another app. Fractions adapt to a rotated or folded display.
    void resumeAt(float fx, float fy, boolean expanded, String dock) {
        if (large != expanded) toggleSize();
        if (Float.isFinite(fx)) x=left+Math.round(Math.max(0,Math.min(1,fx))*(right-left-width));
        if (Float.isFinite(fy)) y=top+Math.round(Math.max(0,Math.min(1,fy))*(bottom-top-height));
        side=("left".equals(dock)||"right".equals(dock))?dock:null;
        dragging=false;
        pending=null;
        align();
    }

    void start() { start(Float.NaN); }

    void start(float localX) {
        finger=localX*density;
        startX=x;
        startY=y;
        dragging=side == null;
        moved=false;
        pending=null;
    }

    boolean drag(float dx, float dy) {
        if (!dragging || !Float.isFinite(dx) || !Float.isFinite(dy)) return false;
        if (!moved && Math.hypot(dx,dy) < 4) return false;
        moved=true;
        int raw = Math.round(startX+dx*density);
        // Ignore small corrections and vertical travel along an edge.
        pending = null;
        if (Math.abs(dx) > .32f * Math.abs(dy)) {
            int outside=Math.round(.56f*width);
            if (dx<0 && (raw <= left-outside || raw+finger<=left+1)) pending = "left";
            if (dx>0 && (raw >= right-width+outside || raw+finger>=right-1)) pending = "right";
        }
        x=bound(raw, left-Math.round(.57f*width), right-Math.round(.43f*width));
        y=bound(Math.round(startY+dy*density), top, bottom-height);
        return true;
    }

    void end(boolean snap) {
        if (!dragging) return;
        dragging=false;
        if (snap && moved) side = pending;
        // Overshoot belongs to the drag only. Cancelling or releasing short
        // of the docking threshold must leave the entire pet on screen.
        if(side==null)x=bound(x,left,right-width);
        pending = null;
        align();
    }

    private void align() {
        if ("left".equals(side)) x=left;
        if ("right".equals(side)) x=right-width;
    }

    void restore() { side=null; }

    // Never overwrite the full footprint with the tiny tab or its transient reminder.
    Box bounds(boolean notice) {
        if (side==null) return new Box(x,y,width,height);
        int w=Math.min(right-left, dp(notice ? 216 : 43));
        int h=Math.min(bottom-top, dp(62));
        return new Box("left".equals(side) ? left : right-w,
                bound(y+(height-h)/2, top, bottom-h), w, h);
    }
}
