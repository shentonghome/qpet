package com.qpet.mobile;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.SystemClock;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.view.HapticFeedbackConstants;
import android.view.View;

/**
 * Finite touch vocabulary. Never accept arbitrary amplitudes, patterns or
 * durations across the bridge. All effects are brief and non-repeating.
 */
final class GardenHaptics {
    private long last = -1000;
    private boolean probed;
    private Vibrator motor;
    private boolean tick, low, click;

    static boolean accepts(String kind) {
        if (kind == null) return false;
        switch (kind) {
            case "plant": case "water": case "harvest": case "root":
            case "berry": case "flower": case "finish": case "craft": return true;
            default: return false;
        }
    }

    // A late frame must not turn into a burst of delayed taps. A stronger
    // closing cue can follow the last crop, but cannot interrupt the pulse.
    boolean allow(String kind, long when, long now) {
        if (!accepts(kind) || now < when || now - when > 100) return false;
        long spacing = "finish".equals(kind) || "craft".equals(kind) ? 44 :
                Build.VERSION.SDK_INT < 34 && motor == null ? 96 : 58;
        if (now - last < spacing) return false;
        last = now;
        return true;
    }

    @SuppressWarnings("deprecation")
    void play(View view, String kind, long when) {
        try {
            if (!view.isHapticFeedbackEnabled() || !view.hasWindowFocus() ||
                    !view.isAttachedToWindow() || !allow(kind, when, SystemClock.uptimeMillis())) return;
            Context context = view.getContext();
            if (Settings.System.getInt(context.getContentResolver(),
                    Settings.System.HAPTIC_FEEDBACK_ENABLED, 1) == 0) return;
            if (Build.VERSION.SDK_INT >= 31 && playPrimitive(context, kind)) return;
            // Let Android scale or skip taps on less precise hardware. In
            // particular SEGMENT_FREQUENT_TICK can be silent on coarse ERMs.
            view.performHapticFeedback(fallback(kind));
        } catch (RuntimeException unavailable) {
            // Vendor haptics and settings access are optional.
        }
    }

    static int fallback(String kind) {
        if ("finish".equals(kind) || "craft".equals(kind))
            return Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM :
                    HapticFeedbackConstants.CONTEXT_CLICK;
        boolean firm = "root".equals(kind) || "harvest".equals(kind);
        if (Build.VERSION.SDK_INT >= 34) return firm ? HapticFeedbackConstants.SEGMENT_TICK :
                HapticFeedbackConstants.SEGMENT_FREQUENT_TICK;
        return firm ? HapticFeedbackConstants.KEYBOARD_TAP : HapticFeedbackConstants.CLOCK_TICK;
    }

    @android.annotation.TargetApi(31)
    @SuppressWarnings("deprecation")
    private boolean playPrimitive(Context context, String kind) {
        if (!probed) {
            probed = true;
            VibratorManager manager = context.getSystemService(VibratorManager.class);
            if (manager == null) return false;
            Vibrator device = manager.getDefaultVibrator();
            if (!device.hasVibrator()) return false;
            boolean[] support = device.arePrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_TICK,
                    VibrationEffect.Composition.PRIMITIVE_LOW_TICK, VibrationEffect.Composition.PRIMITIVE_CLICK);
            tick = support[0]; low = support[1]; click = support[2];
            if (tick || low) motor = device;
        }
        if (motor == null) return false;
        int light = tick ? VibrationEffect.Composition.PRIMITIVE_TICK : VibrationEffect.Composition.PRIMITIVE_LOW_TICK;
        int soft = low ? VibrationEffect.Composition.PRIMITIVE_LOW_TICK : light;
        int firm = click ? VibrationEffect.Composition.PRIMITIVE_CLICK : soft;
        VibrationEffect.Composition pattern = VibrationEffect.startComposition();
        switch (kind) {
            case "plant": pattern.addPrimitive(soft, .36f); break;
            case "water": pattern.addPrimitive(soft, .20f); break;
            case "flower": pattern.addPrimitive(light, .24f); break;
            case "berry": pattern.addPrimitive(light, .42f); break;
            case "root": pattern.addPrimitive(firm, .42f); break;
            case "harvest": pattern.addPrimitive(soft, .56f); break;
            case "craft": pattern.addPrimitive(soft, .30f).addPrimitive(firm, .52f, 22); break;
            case "finish": pattern.addPrimitive(light, .40f).addPrimitive(light, .62f, 24); break;
            default: return false;
        }
        if (Build.VERSION.SDK_INT >= 33) {
            motor.vibrate(pattern.compose(), new VibrationAttributes.Builder()
                    .setUsage(VibrationAttributes.USAGE_TOUCH).build());
        } else {
            motor.vibrate(pattern.compose(), new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        }
        return true;
    }
}
