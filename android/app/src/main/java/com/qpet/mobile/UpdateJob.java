package com.qpet.mobile;

import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import org.json.JSONObject;
import org.json.JSONException;

/** One user-initiated transfer per application process, independent of WebView lifetime. */
final class UpdateJob {
    private final Context app;
    private final ReleaseClient client;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final Runnable notify;
    private JSONObject task;
    private boolean running;
    private String stop;
    private String version;
    private int percent;
    private UpdateService service;
    private int generation;
    UpdateJob(Context app,ReleaseClient client,Runnable notify){
        this.app=app;
        this.client=client;
        this.notify=notify;
        task=client.restore();
        if(task!=null){
            version=task.optString("version");
            percent=task.optInt("percent");
        }
    }
    static JSONObject error(String code) {
        try{return new JSONObject().put("error",code).put("code",code);}
        catch(JSONException impossible){throw new IllegalStateException(impossible);}
    }
    JSONObject status(){
        try{return new JSONObject().put("task",task==null?JSONObject.NULL:task);}
        catch(JSONException impossible){throw new IllegalStateException(impossible);}
    }
    boolean active(){return running;}
    boolean ready(){return task!=null&&"ready".equals(task.optString("phase"));}
    private void emit(){
        notify.run();
        if(service!=null)service.display(task,running);
        else if(!running)UpdateService.finished(app,task);
    }
    private void set(String phase,String code,int done,String reason,boolean delta){
        percent=done;
        try{
            task=new JSONObject().put("version",version).put("phase",phase).put("code",code)
                .put("percent",done).put("reason",reason).put("delta",delta)
                .put("file","QPet-"+version+"-android.apk");
        }catch(JSONException impossible){throw new IllegalStateException(impossible);}
        emit();
    }
    JSONObject start(String expected,boolean resume){
        if(running||ready()||resume&&task==null)return error("BUSY");
        if(resume)expected=version;
        try{if(ReleaseClient.number(expected)<=ReleaseClient.number(client.installedVersion))return error("CHANGED");}
        catch(Exception invalid){return error("CHANGED");}
        version=expected;
        stop=null;
        running=true;
        client.begin();
        final int token=++generation;
        set("checking","",resume?percent:0,"",false);
        try{app.startForegroundService(new Intent(app,UpdateService.class));}
        catch(RuntimeException limited){Log.i("QPet","Update foreground unavailable");}
        new Thread(()->{
            String code="";
            try{
                JSONObject fresh=client.checkRelease();
                if(fresh.optBoolean("latest")||!version.equals(fresh.optString("version")))
                    throw new java.io.IOException("CHANGED");
                client.download(value->{
                    String stage=client.stage(),reason=client.reason();
                    boolean delta=client.delta();
                    main.post(()->{
                        if(running&&token==generation&&stop==null)set(stage,"",value,reason,delta);
                    });
                });
            }catch(Exception failure){
                code=client.failed(failure);
                Log.i("QPet","Update "+client.stage()+" v"+version+" "+code);
            }
            String result=code;
            main.post(()->{
                if(token!=generation)return;
                running=false;
                String outcome=stop==null?result:stop;
                if("CANCEL".equals(outcome)){discard();return;}
                if(outcome.isEmpty()){set("ready","",100,"",false);return;}
                if("CHANGED".equals(outcome))client.discard();
                set("PAUSED".equals(outcome)?"paused":"error",outcome,
                    "VERIFY".equals(outcome)?0:percent,client.reason(),client.delta());
            });
        },"QPet transfer").start();
        return status();
    }
    JSONObject stop(boolean discard){
        if(running){
            stop=discard?"CANCEL":"PAUSED";
            client.stop(discard);
        }else if(discard&&!ready())discard();
        return status();
    }
    void discard(){
        if(running)return;
        client.discard();
        task=null;
        percent=0;
        emit();
    }
    void installResult(String code){
        if(running||!ready())return;
        if("VERIFY".equals(code)){
            client.discard();
            set("error",code,0,"",false);
        }else{
            app.getSharedPreferences("release-transfer",Context.MODE_PRIVATE).edit().putString("installError",code).apply();
            set("ready",code,100,"",false);
        }
    }
    void attach(UpdateService value){
        service=value;
        service.display(task,running);
    }
    void detach(UpdateService value){if(service==value)service=null;}
}
