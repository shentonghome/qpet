package com.qpet.mobile;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import org.json.JSONObject;
import java.time.Instant;
import java.time.ZoneId;

import static com.qpet.mobile.CareSchedule.*;

/** On-device only. A single job for the current pet, never a queue per slot. */
final class CareAlerts {
    static final int PERMISSION=785, JOB=791, NEXT_JOB=793, NOTE=792;
    static final String OPEN="com.qpet.mobile.CARE";
    private static final String CHANNEL="care.v1";
    private static final String[] KINDS={"heal","water","feed","scoop"};
    private final Context app;
    private final SharedPreferences prefs;
    private final NotificationManager notes;
    private final JobScheduler jobs;
    private String opened;

    CareAlerts(Context context){
        app=context.getApplicationContext();
        prefs=app.getSharedPreferences("care-notices",Context.MODE_PRIVATE);
        notes=app.getSystemService(NotificationManager.class);
        jobs=app.getSystemService(JobScheduler.class);
    }
    boolean allowed(){
        if(Build.VERSION.SDK_INT>=33&&app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
            !=PackageManager.PERMISSION_GRANTED)return false;
        NotificationChannel channel=notes.getNotificationChannel(CHANNEL);
        return notes.areNotificationsEnabled()&&(channel==null||channel.getImportance()!=NotificationManager.IMPORTANCE_NONE);
    }
    private boolean enabled(String kind){return prefs.getBoolean(kind,false);}
    private boolean any(){for(String kind:KINDS)if(enabled(kind))return true;return false;}

    JSONObject config(){
        JSONObject result=new JSONObject();
        try{
            for(String k:KINDS)result.put(k,enabled(k));
            result.put("private",prefs.getBoolean("private",true)).put("allowed",allowed());
        }catch(Exception ignored){}
        return result;
    }
    JSONObject configure(String patch){
        try {
            JSONObject source=new JSONObject(patch);
            SharedPreferences.Editor edit=prefs.edit();
            boolean permission=allowed();
            for(String key:KINDS)if(source.has(key))edit.putBoolean(key,permission&&source.optBoolean(key));
            if(source.has("private"))edit.putBoolean("private",source.optBoolean("private",true));
            edit.apply();
            cancel();
        }catch(Exception ignored){}
        return config();
    }

    void cancel(){
        try{jobs.cancel(JOB);jobs.cancel(NEXT_JOB);notes.cancel(NOTE);}catch(RuntimeException ignored){}
    }

    private static String day(long now){
        return Instant.ofEpochMilli(now).atZone(ZoneId.systemDefault()).toLocalDate().toString();
    }
    private int count(long now){return day(now).equals(prefs.getString("day",""))?prefs.getInt("count",0):0;}
    private boolean sent(CareSchedule s,String kind){return prefs.getBoolean(s.family+kind,false);}

    void foreground(String snapshot){
        cancel();
        if(!any())return;
        try{
            CareSchedule s=new CareSchedule(snapshot);
            SharedPreferences.Editor edit=prefs.edit();
            for(String key:KINDS)if(s.when(key)>System.currentTimeMillis())edit.remove(s.family+key);
            edit.apply();
        }catch(Exception ignored){}
    }

    // Only the most recent notification from this installation can open a
    // shortcut. Validate the snapshot again, including after process death.
    void capture(Intent intent){
        if(intent==null||!OPEN.equals(intent.getAction()))return;
        String token=intent.getStringExtra("token");
        if(token!=null&&token.equals(prefs.getString("token",null))){
            opened=token;
            prefs.edit().remove("token").apply();
        }
        intent.removeExtra("token");
    }
    String take(String snapshot){
        String token=opened;
        if(token==null)return "";
        opened=null;
        try{
            CareSchedule s=new CareSchedule(snapshot);
            for(String k:KINDS)if(enabled(k)&&token.startsWith(s.family+k+".")&&
                    s.when(k)<=System.currentTimeMillis())return k;
        }catch(Exception ignored){}
        return "";
    }

    private void schedule(long at,long now,int running){
        if(at==NONE)return;
        // Do not cancel the job that is currently delivering its reminder.
        int id=running==JOB?NEXT_JOB:JOB;
        JobInfo info=new JobInfo.Builder(id,new ComponentName(app,CareJob.class))
            .setMinimumLatency(Math.max(at-now,MINUTE)).setPersisted(true).build();
        jobs.schedule(info);
    }
    void background(String snapshot,boolean blocked){
        prefs.edit().putBoolean("blocked",blocked).apply();
        if(blocked||!any()){cancel();return;}
        check(snapshot,System.currentTimeMillis(),false);
    }

    void check(String snapshot,long now,boolean maySend){check(snapshot,now,maySend,0);}
    void check(String snapshot,long now,boolean maySend,int running){
        if(!any()||prefs.getBoolean("blocked",false)||!allowed())return;
        try{
            CareSchedule s=new CareSchedule(snapshot);
            long next=NONE;
            String kind=null;
            long last=prefs.getLong("last",0);
            long earliest=Math.max(now,last+3*HOUR);
            if(count(now)>=2){
                ZoneId zone=ZoneId.systemDefault();
                earliest=Math.max(earliest,Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
                    .plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli());
            }
            SharedPreferences.Editor edit=prefs.edit();
            for(String k:KINDS){
                long due=s.when(k);
                if(due>now)edit.remove(s.family+k);
                if(!enabled(k)||due==NONE||sent(s,k)&&due<=now)continue;
                if(!k.equals("heal"))due=Math.max(due,s.seenAt+2*HOUR);
                long at=s.afterQuiet(Math.max(due,earliest),ZoneId.systemDefault());
                if(at<next){next=at;kind=k;}
            }
            edit.apply();
            if(kind==null)return;
            if(!maySend||next>now){
                schedule(maySend?next:Math.max(now+10*MINUTE,next),now,running);
                return;
            }
            boolean both=(kind.equals("feed")||kind.equals("water"))&&enabled("feed")&&enabled("water")&&
                s.feed<=now&&s.water<=now&&!sent(s,"feed")&&!sent(s,"water");
            String token=s.family+kind+"."+now;
            if(!post(s,kind,both,token))return;
            edit=prefs.edit().putBoolean(s.family+kind,true).putLong("last",now)
                .putString("token",token).putString("day",day(now)).putInt("count",count(now)+1);
            if(both)edit.putBoolean(s.family+"feed",true).putBoolean(s.family+"water",true);
            edit.apply();
            check(snapshot,now,false,running);
        }catch(Exception ignored){ /* Never overwrite an unreadable save. */ }
    }
    private boolean post(CareSchedule s,String kind,boolean both,String token){
        if(Build.VERSION.SDK_INT>=33&&app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
            !=PackageManager.PERMISSION_GRANTED)return false;
        String channel="scoop".equals(kind)?CHANNEL+".quiet":CHANNEL;
        NotificationChannel c=new NotificationChannel(channel,s.words.channel("scoop".equals(kind)),NotificationManager.IMPORTANCE_LOW);
        c.enableVibration(false);
        c.setSound(null,null);
        notes.createNotificationChannel(c);
        if(notes.getNotificationChannel(channel).getImportance()==NotificationManager.IMPORTANCE_NONE)return false;
        Intent home=new Intent(app,MainActivity.class).setAction(OPEN).putExtra("token",token)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent intent=PendingIntent.getActivity(app,NOTE,home,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder notice=new Notification.Builder(app,channel).setSmallIcon(R.drawable.ic_paw)
            .setContentTitle(s.words.title()).setContentText(s.message(kind,both)).setAutoCancel(true)
            .setOnlyAlertOnce(true).setContentIntent(intent).setCategory(Notification.CATEGORY_REMINDER);
        if(prefs.getBoolean("private",true)){
            Notification hide=new Notification.Builder(app,channel).setContentTitle("QPet")
                .setSmallIcon(R.drawable.ic_paw).setContentText(s.words.hidden()).build();
            notice.setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(hide);
        }else notice.setVisibility(Notification.VISIBILITY_PUBLIC);
        notes.notify(NOTE,notice.build());
        return true;
    }
}
