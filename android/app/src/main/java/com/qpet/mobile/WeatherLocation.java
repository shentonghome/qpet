package com.qpet.mobile;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import org.json.JSONException;
import org.json.JSONObject;

/** Only an explicit request in a resumed activity can start a location fix. */
final class WeatherLocation implements LocationListener {
    static final int PERMISSION = 841;
    private final MainActivity activity;
    private final LocationManager manager;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable timeout = () -> finish(null);
    private CancellationSignal cancellation;
    private boolean asking;
    private boolean reading;
    private int token;

    WeatherLocation(MainActivity owner) {
        activity = owner;
        manager = owner.getSystemService(LocationManager.class);
    }

    void request(int id) {
        if (token!=0 || !activity.isVisible()) {
            PetSession.get(activity).weatherResult(id,null);
            return;
        }
        token=id;
        if (allowed()) resume();
        else {
            asking=true;
            activity.requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION},PERMISSION);
        }
    }

    private boolean allowed() {
        return activity.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
    }

    void permissionResult() {
        asking=false;
        if (!allowed()) finish(null);
        else resume();
    }

    @SuppressWarnings("deprecation")
    @SuppressLint("MissingPermission")
    void resume() {
        if (token==0 || asking || reading || !activity.isVisible()) return;
        if (!allowed() || manager==null) { finish(null); return; }
        try {
            String provider=LocationManager.NETWORK_PROVIDER;
            if (Build.VERSION.SDK_INT>=31 && manager.isProviderEnabled(LocationManager.FUSED_PROVIDER))
                provider=LocationManager.FUSED_PROVIDER;
            if (!manager.isProviderEnabled(provider)) { finish(null); return; }
            Location last=manager.getLastKnownLocation(provider);
            if (recent(last)) { onLocationChanged(last); return; }
            reading=true;
            ui.postDelayed(timeout,14000);
            if (Build.VERSION.SDK_INT>=30) {
                cancellation=new CancellationSignal();
                int current=token;
                manager.getCurrentLocation(provider,cancellation,activity.getMainExecutor(),point -> {
                    if (current==token && reading) onLocationChanged(point);
                });
            } else manager.requestSingleUpdate(provider,this,Looper.getMainLooper());
        } catch (RuntimeException unavailable) { finish(null); }
    }

    private boolean recent(Location value) {
        if (value==null) return false;
        long age=SystemClock.elapsedRealtimeNanos()-value.getElapsedRealtimeNanos();
        return age>=0 && age<3600_000_000_000L;
    }

    @Override public void onLocationChanged(Location point) {
        try {
            finish(activity.isVisible() && allowed() && recent(point)
                    ? WeatherClient.coarse(point.getLatitude(),point.getLongitude()) : null);
        } catch (JSONException invalid) { finish(null); }
    }
    @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
    @Override public void onProviderDisabled(String provider) { finish(null); }
    @Override public void onProviderEnabled(String provider) {}
    void pause() { if (reading) finish(null); }
    void destroy() { finish(null); }

    @SuppressLint("MissingPermission")
    private void finish(JSONObject result) {
        if (token==0) return;
        int id=token;
        token=0;
        ui.removeCallbacks(timeout);
        if (reading) {
            reading=false;
            if (cancellation!=null) cancellation.cancel();
            else try { manager.removeUpdates(this); } catch (RuntimeException ignored) {}
        }
        asking=false;
        cancellation=null;
        PetSession.get(activity).weatherResult(id,result);
    }
}
