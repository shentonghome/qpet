package com.qpet.mobile;

import android.content.Context;
import android.os.Build;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.WindowManager;
import android.widget.FrameLayout;

/**
 * Use the pet's own tiny window. Outside touches still go to their target
 * app. Only the menu takes focus for Back, and never requests an IME.
 */
@android.annotation.SuppressLint("ViewConstructor") // WindowManager only. Never inflated from XML.
final class OverlayFrame extends FrameLayout {
    private final WindowManager.LayoutParams window;
    private final Runnable relayout, onDismiss;
    private final Runnable expire = this::dismiss;
    private Runnable unregister;
    private boolean open;

    OverlayFrame(Context context, WindowManager.LayoutParams window, Runnable relayout, Runnable onDismiss) {
        super(context);
        this.window = window;
        this.relayout = relayout;
        this.onDismiss = onDismiss;
    }

    void menu(boolean visible) {
        if (open == visible) return;
        open = visible;
        if (open) {
            window.flags &= ~WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
            window.flags |= WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH |
                    WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_ALT_FOCUSABLE_IM;
            if (Build.VERSION.SDK_INT >= 33) unregister = Back.attach(this);
            // Release focus even if the renderer stalls before its own timeout.
            postDelayed(expire, 5500);
        } else {
            removeCallbacks(expire);
            if (unregister != null) unregister.run();
            unregister = null;
            window.flags &= ~(WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH | WindowManager.LayoutParams.FLAG_ALT_FOCUSABLE_IM);
            window.flags |= WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
        }
        relayout.run();
    }

    boolean dismiss() {
        if (!open) return false;
        menu(false);
        onDismiss.run();
        return true;
    }

    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        if (event.getActionMasked() == MotionEvent.ACTION_OUTSIDE) {
            dismiss();
            return false;
        }
        return super.dispatchTouchEvent(event);
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if (open && (event.getKeyCode() == KeyEvent.KEYCODE_BACK ||
                event.getKeyCode() == KeyEvent.KEYCODE_ESCAPE)) {
            if (event.getAction() == KeyEvent.ACTION_UP && !event.isCanceled()) dismiss();
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) dismiss();
    }

    @android.annotation.TargetApi(33)
    private static final class Back {
        static Runnable attach(OverlayFrame view) {
            android.window.OnBackInvokedDispatcher dispatcher = view.findOnBackInvokedDispatcher();
            if (dispatcher == null) return null;
            android.window.OnBackInvokedCallback callback = view::dismiss;
            dispatcher.registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_OVERLAY, callback);
            return () -> dispatcher.unregisterOnBackInvokedCallback(callback);
        }
    }
}
