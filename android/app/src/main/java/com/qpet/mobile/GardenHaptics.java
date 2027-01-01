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

    static float strength(String wire) {
        return wire.startsWith("soft.") ? .55f : wire.startsWith("firm.") ? 1.48f : 1f;
    }

    static String cue(String wire) {
        return strength(wire) == 1f ? wire : wire.substring(5);
    }

    static boolean accepts(String kind) {
        if (kind == null) return false;
        switch (cue(kind)) {
            case "plant": case "water": case "harvest": case "root":
            case "berry": case "flower": case "finish": case "craft":
            case "stroke": case "grain": case "ear": case "chin": case "belly":
            case "pat": case "rump": case "paw": case "purr": case "nuzzle":
            case "snap": case "lightPlace": case "heavyPlace": case "menu": case "bite": return true;
            default: return false;
        }
    }

    // A late frame must not turn into a burst of delayed taps. A stronger
    // closing cue can follow the last crop, but cannot interrupt the pulse.
    boolean allow(String kind, long when, long now) {
        if (!accepts(kind) || now < when || now - when > 100) return false;
        kind = cue(kind);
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
            float gain = strength(kind);
            kind = cue(kind);
            if (Build.VERSION.SDK_INT >= 31) {
                try {
                    if (playPrimitive(context, kind, gain)) return;
                } catch (RuntimeException unavailable) {
                    motor = null;
                }
            }
            // Don't approximate purring with continuous strong vibrations.
            if ("purr".equals(kind) || (gain < 1 && "stroke".equals(kind) &&
                    Build.VERSION.SDK_INT < 34)) return;
            // Let Android scale or skip taps on less precise hardware. In
            // particular SEGMENT_FREQUENT_TICK can be silent on coarse ERMs.
            view.performHapticFeedback(fallback(kind));
        } catch (RuntimeException unavailable) {
            // Vendor haptics and settings access are optional.
        }
    }

    static int fallback(String kind) {
        if ("finish".equals(kind) || "craft".equals(kind) || "heavyPlace".equals(kind) ||
                "paw".equals(kind) || "bite".equals(kind))
            return Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM :
                    HapticFeedbackConstants.CONTEXT_CLICK;
        boolean firm = "root".equals(kind) || "harvest".equals(kind) || "pat".equals(kind) ||
                "rump".equals(kind) || "snap".equals(kind) || "menu".equals(kind) || "grain".equals(kind);
        if (Build.VERSION.SDK_INT >= 34) return firm ? HapticFeedbackConstants.SEGMENT_TICK :
                HapticFeedbackConstants.SEGMENT_FREQUENT_TICK;
        return firm ? HapticFeedbackConstants.KEYBOARD_TAP : HapticFeedbackConstants.CLOCK_TICK;
    }

    @android.annotation.TargetApi(31)
    @SuppressWarnings("deprecation")
    private boolean playPrimitive(Context context, String kind, float gain) {
        if (!probed) {
            probed = true;
            VibratorManager manager = context.getSystemService(VibratorManager.class);
            if (manager == null) return false;
            Vibrator device = manager.getDefaultVibrator();
            if (!device.hasVibrator()) return false;
            boolean[] support = device.arePrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_TICK,
                    VibrationEffect.Composition.PRIMITIVE_LOW_TICK, VibrationEffect.Composition.PRIMITIVE_CLICK);
            tick = support[0]; low = support[1]; click = support[2];
            if (tick || low || click) motor = device;
        }
        if (motor == null) return false;
        if (!tick && !low && ("stroke".equals(kind) || "purr".equals(kind) || "ear".equals(kind))) return false;
        int light = tick ? VibrationEffect.Composition.PRIMITIVE_TICK :
                low ? VibrationEffect.Composition.PRIMITIVE_LOW_TICK : VibrationEffect.Composition.PRIMITIVE_CLICK;
        int soft = low ? VibrationEffect.Composition.PRIMITIVE_LOW_TICK : light;
        int firm = click ? VibrationEffect.Composition.PRIMITIVE_CLICK : soft;
        VibrationEffect.Composition pattern = VibrationEffect.startComposition();
        switch (kind) {
            case "stroke": pattern.addPrimitive(soft, .17f * gain); break;
            case "grain": pattern.addPrimitive(light, .27f * gain).addPrimitive(soft, .14f * gain, 18); break;
            case "ear": pattern.addPrimitive(light, .15f * gain); break;
            case "chin": pattern.addPrimitive(soft, .22f * gain).addPrimitive(soft, .13f * gain, 31); break;
            case "belly": pattern.addPrimitive(soft, .28f * gain); break;
            case "pat": pattern.addPrimitive(firm, .42f * gain).addPrimitive(soft, .17f * gain, 51); break;
            case "rump": pattern.addPrimitive(firm, .56f * gain).addPrimitive(soft, .23f * gain, 58); break;
            case "paw": pattern.addPrimitive(firm, .62f * gain); break;
            case "purr": pattern.addPrimitive(soft, .13f * gain).addPrimitive(soft, .11f * gain, 26); break;
            case "nuzzle": pattern.addPrimitive(soft, .21f * gain).addPrimitive(soft, .32f * gain, 38); break;
            case "snap": pattern.addPrimitive(light, .33f * gain); break;
            case "lightPlace": pattern.addPrimitive(soft, .39f * gain); break;
            case "heavyPlace": pattern.addPrimitive(firm, .61f * gain).addPrimitive(soft, .25f * gain, 46); break;
            case "menu": pattern.addPrimitive(light, .41f * gain); break;
            case "bite": pattern.addPrimitive(firm, .54f * gain).addPrimitive(light, .37f * gain, 76); break;
            case "plant": pattern.addPrimitive(soft, .36f * gain); break;
            case "water": pattern.addPrimitive(soft, .20f * gain); break;
            case "flower": pattern.addPrimitive(light, .24f * gain); break;
            case "berry": pattern.addPrimitive(light, .42f * gain); break;
            case "root": pattern.addPrimitive(firm, .42f * gain); break;
            case "harvest": pattern.addPrimitive(soft, .56f * gain); break;
            case "craft": pattern.addPrimitive(soft, .30f * gain).addPrimitive(firm, .52f * gain, 22); break;
            case "finish": pattern.addPrimitive(light, .40f * gain).addPrimitive(light, .62f * gain, 24); break;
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
