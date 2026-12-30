package com.qpet.mobile;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.view.Surface;

/** Shared by the nook and the rolling toy. No samples are persisted. Android's sensor frame is
 * fixed to the physical device, even when the activity changes orientation. */
final class TiltSensor implements SensorEventListener {
    interface Output {
        int rotation();
        void onTilt(float right, float down, boolean reset);
    }
    private final Output output;
    private final SensorManager sensors;
    private final Sensor sensor;
    private final Filter filter = new Filter();
    private long last;
    private boolean running;

    TiltSensor(Context app, Output target) {
        output = target;
        sensors = app.getSystemService(SensorManager.class);
        Sensor gravity = sensors == null ? null : sensors.getDefaultSensor(Sensor.TYPE_GRAVITY);
        sensor = gravity != null || sensors == null ? gravity : sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
    }

    boolean available() { return sensor != null; }
    boolean active() { return running; }

    void enable(boolean value) {
        if (!available() || value == running) return;
        last = 0;
        filter.orientation = -1;
        if (value) running = sensors.registerListener(this, sensor, 40000);
        else {
            sensors.unregisterListener(this);
            running = false;
        }
    }

    @Override public void onAccuracyChanged(Sensor s, int accuracy) {}

    @Override public void onSensorChanged(SensorEvent event) {
        if (!running || event.values.length < 3) return;
        long now = event.timestamp;
        if (last > 0 && now-last < 35000000L) return;
        last = now;
        if (filter.update(event.values[0], event.values[1], event.values[2],
                output.rotation(), sensor.getType()==Sensor.TYPE_ACCELEROMETER)) {
            output.onTilt(filter.right, filter.down, filter.reset);
        }
    }

    static final class Filter {
        private int orientation = -1;
        private float baselineX, baselineY, filteredX, filteredY;
        float right, down;
        boolean reset;

        private static float bounded(float a) {
            float magnitude = Math.max(0, Math.abs(a)-0.029f);
            return Math.copySign(Math.min(1, magnitude*2.75f), a);
        }

        boolean update(float x, float y, float z, int rotation, boolean raw) {
            float length = (float)Math.sqrt(x*x+y*y+z*z);
            if (!Float.isFinite(length) || length < 6.9f || length > 13.0f) return false;
            float r, d;
            switch (rotation) {
                case Surface.ROTATION_90: r = y; d = x; break;
                case Surface.ROTATION_180: r = x; d = -y; break;
                case Surface.ROTATION_270: r = -y; d = -x; break;
                default: r = -x; d = y;
            }
            // Neutral is the actual reading on entry, resume or rotation, including
            // upright phones. The Z component keeps pitch responsive there.
            float slope = r/length;
            float pitch = (float)Math.atan2(d,z);
            reset = orientation != rotation;
            if (reset) {
                orientation = rotation;
                filteredX = baselineX = slope;
                filteredY = baselineY = pitch;
            }
            float k = raw ? 0.19f : 0.39f;
            filteredX += (slope-filteredX)*k;
            float delta = pitch-filteredY;
            filteredY += (float)Math.atan2(Math.sin(delta),Math.cos(delta))*k;
            float nextRight = bounded(filteredX-baselineX);
            float nextDown = bounded(filteredY-baselineY);
            // No JS calls for idle devices. Compare with the last delivered
            // angle so small, deliberate movements accumulate. Always send rest.
            if (!reset && Math.abs(nextRight-right)<0.005f && Math.abs(nextDown-down)<0.005f
                    && (nextRight!=0 || right==0) && (nextDown!=0 || down==0)) return false;
            right = nextRight;
            down = nextDown;
            return true;
        }
    }
}
