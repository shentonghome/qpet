package com.qpet.mobile;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import org.json.JSONObject;

/** Updates are started by a user tap. Stop foreground work as soon as the transfer ends. */
public final class UpdateService extends Service {
    private static final String CHANNEL="release-download";
    private static final int ID=5714;
    static final int PERMISSION=5715;
    static final String OPEN="com.qpet.mobile.SHOW_UPDATE";
    private UpdateJob job;
    @Override public IBinder onBind(Intent intent){return null;}
    @Override public int onStartCommand(Intent intent,int flags,int id){
        job=PetSession.get(this).transfer;
        try{
            Notification notice=notification(this,job.status().optJSONObject("task"),true);
            if(Build.VERSION.SDK_INT>=29)startForeground(ID,notice,ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            else startForeground(ID,notice);
            job.attach(this);
        }catch(RuntimeException unavailable){stopSelf();}
        return START_NOT_STICKY;
    }
    @Override public void onTimeout(int id,int type){
        if(job!=null)job.stop(false);
        stopSelf();
    }
    @Override public void onDestroy(){
        if(job!=null)job.detach(this);
        super.onDestroy();
    }
    void display(JSONObject task,boolean running){
        if(running){show(this,task,true);return;}
        job.detach(this);
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
        finished(this,task);
    }
    static void finished(Context app,JSONObject task){show(app,task,false);}
    private static void show(Context app,JSONObject task,boolean running){
        NotificationManager manager=app.getSystemService(NotificationManager.class);
        try{
            if(task==null){manager.cancel(ID);return;}
            if(Build.VERSION.SDK_INT>=33&&app.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                    !=android.content.pm.PackageManager.PERMISSION_GRANTED)return;
            manager.notify(ID,notification(app,task,running));
        }catch(RuntimeException disabled){/* The app still shows status and controls. */}
    }
    public static final class Action extends BroadcastReceiver {
        @Override public void onReceive(Context app,Intent intent){
            UpdateJob job=PetSession.get(app).transfer;
            if("pause".equals(intent.getAction()))job.stop(false);
            if("cancel".equals(intent.getAction()))job.stop(true);
            if("resume".equals(intent.getAction()))job.start(null,true);
        }
    }
    private static Notification.Action control(Context app,String verb,int text){
        PendingIntent pending=PendingIntent.getBroadcast(app,text,new Intent(app,Action.class).setAction(verb),
            PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(null,app.getString(text),pending).build();
    }
    static Notification notification(Context app,JSONObject task,boolean running){
        NotificationManager manager=app.getSystemService(NotificationManager.class);
        NotificationChannel channel=new NotificationChannel(CHANNEL,app.getString(R.string.update_channel),
                NotificationManager.IMPORTANCE_LOW);
        channel.setSound(null,null);
        manager.createNotificationChannel(channel);
        String phase=task==null?"checking":task.optString("phase");
        int percent=task==null?0:task.optInt("percent");
        String version=task==null?"":task.optString("version","");
        boolean ready="ready".equals(phase),receiving="downloading".equals(phase);
        int label=ready?R.string.update_ready:"error".equals(phase)?R.string.update_failed:
                "paused".equals(phase)?R.string.update_paused:receiving?R.string.update_channel:R.string.update_check;
        Intent intent=new Intent(app,MainActivity.class).setAction(OPEN)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent open=PendingIntent.getActivity(app,ID,intent,
                PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder=new Notification.Builder(app,CHANNEL)
            .setSmallIcon(R.drawable.ic_paw).setContentTitle("QPet"+(version.isEmpty()?"":" · v"+version))
            .setContentText(app.getString(label)+(receiving?" · "+percent+"%":""))
            .setContentIntent(open).setOnlyAlertOnce(true).setShowWhen(false)
            .setOngoing(running).setAutoCancel(!running);
        if(!ready){
            builder.setProgress(100,percent,running&&!receiving)
                .addAction(running?control(app,"pause",R.string.update_pause):control(app,"resume",R.string.update_resume))
                .addAction(control(app,"cancel",R.string.update_cancel));
        }
        return builder.build();
    }
}
