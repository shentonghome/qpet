package com.qpet.mobile;

import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.PowerManager;
import android.view.Display;
import android.view.Window;
import android.view.WindowManager;

/** All listeners and rate hints belong to the visible room, never the overlay. */
final class RoomDisplay implements DisplayManager.DisplayListener {
    private final MainActivity owner;
    private final DisplayManager screens;
    private final PowerManager power;
    private final Runnable changed;
    private boolean active, high;
    private Runnable stopThermal;
    int thermal, refreshRate = 60;

    RoomDisplay(MainActivity activity, Runnable callback) {
        owner=activity;
        changed=callback;
        screens=activity.getSystemService(DisplayManager.class);
        power=activity.getSystemService(PowerManager.class);
    }

    void start(){
        if (active) return;
        active=true;
        if (screens!=null) screens.registerDisplayListener(this,null);
        if (Build.VERSION.SDK_INT>=29 && power!=null) {
            try { stopThermal=Heat.observe(power,this::update); }
            catch(RuntimeException ignored) {}
        }
        update();
    }
    void stop(){
        if (!active) return;
        active=false;
        if (screens!=null) screens.unregisterDisplayListener(this);
        if (stopThermal!=null) {
            try { stopThermal.run(); } catch(RuntimeException ignored) {}
            stopThermal=null;
        }
        request(0);
    }
    void quality(boolean ultra){
        if (high==ultra) return;
        high=ultra;
        update();
    }
    @android.annotation.TargetApi(29)
    private static final class Heat {
        static Runnable observe(PowerManager power,Runnable changed){
            PowerManager.OnThermalStatusChangedListener listener=status->changed.run();
            power.addThermalStatusListener(listener);
            return ()->power.removeThermalStatusListener(listener);
        }
        static int level(PowerManager power){
            try { return power.getCurrentThermalStatus(); }
            catch(RuntimeException ignored){ return 0; }
        }
    }
    static float choose(float[] rates, boolean high, int heat){
        if (!high||heat>=2) return 0;
        float choice=0;
        for (float rate:rates) if (rate>=88 && rate<=121 && (choice==0||rate<choice)) choice=rate;
        return choice;
    }
    private void request(float rate){
        Window window=owner.getWindow();
        WindowManager.LayoutParams attr=window.getAttributes();
        if (Math.abs(attr.preferredRefreshRate-rate)<.1f) return;
        attr.preferredRefreshRate=rate;
        window.setAttributes(attr);
    }
    @SuppressWarnings("deprecation")
    private void update(){
        if (!active) return;
        Display display=owner.getWindowManager().getDefaultDisplay();
        if (display==null) return;
        int hz=Math.round(display.getRefreshRate());
        int heat=power==null?0:power.isPowerSaveMode()?2:Build.VERSION.SDK_INT>=29?Heat.level(power):0;
        Display.Mode current=display.getMode();
        Display.Mode[] modes=display.getSupportedModes();
        float[] rates=new float[modes.length];
        for(int i=0;i<modes.length;i++) {
            Display.Mode mode=modes[i];
            if(mode.getPhysicalWidth()==current.getPhysicalWidth() && mode.getPhysicalHeight()==current.getPhysicalHeight())
                rates[i]=mode.getRefreshRate();
        }
        request(choose(rates,high,heat));
        if (refreshRate!=hz||heat!=thermal){
            refreshRate=hz>0?hz:60;
            thermal=heat;
            changed.run();
        }
    }
    public void onDisplayAdded(int id) {}
    public void onDisplayRemoved(int id) {}
    public void onDisplayChanged(int id){update();}
}
