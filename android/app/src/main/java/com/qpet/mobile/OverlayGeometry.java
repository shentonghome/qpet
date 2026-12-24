package com.qpet.mobile;

/** Coordinates are physical pixels. Gesture deltas and the renderer's tab sizes are dp. */
final class OverlayGeometry {
    private float density;
    private int left, top, right, bottom;
    private int x, y, width, height, startX, startY;
    private boolean dragging, moved;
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

    void fit(int l, int t, int r, int b, float scale) {
        boolean first = density == 0;
        float fx = first ? .83f : (float) (x-left) / Math.max(1, right-left-width);
        float fy = first ? .61f : (float) (y-top) / Math.max(1, bottom-top-height);
        left=l;
        top=t;
        right=Math.max(l+1, r);
        bottom=Math.max(t+1, b);
        density=scale;
        width=Math.min(right-left, dp(255));
        height=Math.min(bottom-top, dp(342));
        x=bound(left+Math.round(fx*(right-left-width)), left, right-width);
        y=bound(top+Math.round(fy*(bottom-top-height)), top, bottom-height);
        align();
        dragging=false;
    }

    void start() {
        startX=x;
        startY=y;
        dragging=side == null;
        moved=false;
    }

    boolean drag(float dx, float dy) {
        if (!dragging || !Float.isFinite(dx) || !Float.isFinite(dy)) return false;
        if (!moved && Math.hypot(dx,dy) < 4) return false;
        moved=true;
        x=bound(Math.round(startX+dx*density), left, right-width);
        y=bound(Math.round(startY+dy*density), top, bottom-height);
        return true;
    }

    void end(boolean snap) {
        if (!dragging) return;
        dragging=false;
        if (!snap || !moved) return;
        int[] gaps = {x-left, right-x-width, y-top, bottom-y-height};
        String[] names = {"left", "right", "top", "bottom"};
        int closest=0;
        for (int i=1; i<gaps.length; i++) if (gaps[i] < gaps[closest]) closest=i;
        if (gaps[closest] < dp(13)) {
            side=names[closest];
            align();
        }
    }

    private void align() {
        if ("left".equals(side)) x=left;
        if ("right".equals(side)) x=right-width;
        if ("top".equals(side)) y=top;
        if ("bottom".equals(side)) y=bottom-height;
    }

    void restore() { side=null; }

    // Never overwrite the full footprint with the tiny tab or its transient reminder.
    Box bounds(boolean notice) {
        if (side==null) return new Box(x,y,width,height);
        boolean vertical="left".equals(side) || "right".equals(side);
        int w=Math.min(right-left, dp(notice ? 216 : vertical ? 43 : 62));
        int h=Math.min(bottom-top, dp(notice && !vertical ? 88 : vertical ? 62 : 43));
        int px=vertical ? ("left".equals(side) ? left : right-w) :
            bound(x+(width-w)/2, left, right-w);
        int py=vertical ? bound(y+(height-h)/2, top, bottom-h) :
            ("top".equals(side) ? top : bottom-h);
        return new Box(px,py,w,h);
    }
}
