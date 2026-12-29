package com.qpet.mobile;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.view.accessibility.AccessibilityEvent;
import static android.view.accessibility.AccessibilityEvent.*;

/**
 * Optional, local-only attention cues. No node inspection, content extraction,
 * log, input control or stored event history. Start with an empty subscription.
 */
public final class CompanionSignals extends AccessibilityService {
    private static final int SCROLL=TYPE_VIEW_SCROLLED;
    private static final int EDIT=TYPE_VIEW_TEXT_CHANGED;
    private static final int FOCUS=TYPE_VIEW_FOCUSED | TYPE_VIEW_CLICKED | TYPE_VIEW_TEXT_SELECTION_CHANGED;
    private static CompanionSignals connected;
    private int mask;
    private static SharedPreferences prefs(Context c){
        return c.getSharedPreferences("window-signals",Context.MODE_PRIVATE);
    }
    static boolean enabled(Context c){return prefs(c).getBoolean("localOnly",false);}
    static boolean running(){return connected!=null;}
    static void allow(Context c,boolean on){
        prefs(c).edit().putBoolean("localOnly",on).apply();
        if(connected!=null){
            connected.subscribe();
            if(!on)try{connected.disableSelf();}catch(RuntimeException ignored){ /* revoked by the system */ }
        }
    }
    static void synchronize(){
        if(connected!=null)connected.subscribe();
    }
    private void subscribe(){
        int next=enabled(this)&&PetSession.get(this).listeningWindow()?SCROLL | EDIT | FOCUS:0;
        if(mask==next)return;
        // Drop queued events locally even when an OEM disconnects the
        // accessibility binder during a permission or display transition.
        mask=0;
        try{
            AccessibilityServiceInfo info=getServiceInfo();
            if(info==null)return;
            info.eventTypes=next;
            setServiceInfo(info);
            mask=next;
        }catch(RuntimeException ignored){ /* fail closed until the next visible window */ }
    }
    @Override protected void onServiceConnected(){
        connected=this;
        PetSession.get(this).refresh();
    }
    @Override public boolean onUnbind(Intent i){
        if(connected==this)connected=null;
        mask=0;
        PetSession.get(this).refresh();
        return super.onUnbind(i);
    }
    @Override public void onDestroy(){
        if(connected==this){
            connected=null;
            mask=0;
            PetSession.get(this).refresh();
        }
        super.onDestroy();
    }
    @Override public void onInterrupt(){}

    static int classify(AccessibilityEvent event,String owner){
        if(event==null||event.isPassword()||
            (Build.VERSION.SDK_INT>=34&&event.isAccessibilityDataSensitive()))return 0;
        CharSequence app=event.getPackageName();
        if(app==null||app.length()==0||owner.contentEquals(app)||"android".contentEquals(app)||
            "com.android.systemui".contentEquals(app)||"com.android.permissioncontroller".contentEquals(app)||
            "com.google.android.permissioncontroller".contentEquals(app))return 0;
        int type=event.getEventType();
        if(type==SCROLL){
            if(Build.VERSION.SDK_INT<28)return 3;
            int y=event.getScrollDeltaY();
            if(y==0)return 0;
            return y>0?1:-1;
        }
        if(type==EDIT)return 2;
        if((type&FOCUS)!=0 && event.getClassName()!=null){
            String cls=event.getClassName().toString();
            if(cls.endsWith("EditText")||cls.endsWith("TextInput")||cls.endsWith("AutoCompleteTextView"))return 4;
        }
        return 0;
    }
    @Override public void onAccessibilityEvent(AccessibilityEvent event){
        if(connected!=this||mask==0||!enabled(this))return;
        int cue=classify(event,getPackageName());
        if(cue!=0)PetSession.get(this).signal(cue);
    }
}
