package com.qpet.mobile;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.res.AssetManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.Future;
import java.util.concurrent.ScheduledThreadPoolExecutor;

/** Reads only while pressed. PCM is short-lived in RAM; only the model is on disk. */
final class OfflineVoice {
    interface Reply { void deliver(String text,String problem); }
    private static final String PACK = "vosk-model-small-cn-0.22";
    private static final int RATE=16000;
    static final int MAX_PRESS_MS=20000;
    static final int PCM_LIMIT=RATE*2*MAX_PRESS_MS/1000;
    static final String TOO_LONG="这句话太长了，请分开说";
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final ScheduledThreadPoolExecutor DECODE = new ScheduledThreadPoolExecutor(1);
    private static final ExecutorService RECORD = Executors.newSingleThreadExecutor();
    // Model access and eviction are confined to DECODE.
    private static Model model;
    private static Future<?> eviction;
    private volatile boolean released, cancelled;

    private static void copy(AssetManager source,String path,File dest) throws IOException {
        String[] names=source.list(path);
        if(names!=null && names.length>0) {
            if (!dest.isDirectory()&&!dest.mkdirs()) throw new IOException();
            for (String child:names) copy(source,path+"/"+child,new File(dest,child));
        } else {
            try(InputStream in=source.open(path);FileOutputStream out=new FileOutputStream(dest)){
                byte[] buf=new byte[65536];
                for(int n;(n=in.read(buf))!=-1;)out.write(buf,0,n);
            }
        }
    }

    private static void load(Context app) throws IOException {
        if(model!=null)return;
        File root=new File(app.getNoBackupFilesDir(),PACK);
        File marker=new File(root,".complete");
        if(!marker.exists()){
            copy(app.getAssets(),PACK,root);
            if(!marker.createNewFile())throw new IOException();
        }
        try { model=new Model(root.getAbsolutePath()); }
        catch(IOException error) { java.nio.file.Files.deleteIfExists(marker.toPath()); throw error; }
    }

    private static void expire(){
        if(eviction!=null)eviction.cancel(false);
        eviction=DECODE.schedule(()->{ if(model!=null){model.close();model=null;} },60,TimeUnit.SECONDS);
    }
    static String sentence(String json) throws Exception {
        return new JSONObject(json).optString("text","").trim()
                .replaceAll("(?<=[\\u3400-\\u9fff]) +(?=[\\u3400-\\u9fff])","");
    }

    @SuppressLint("MissingPermission") // Dictation checks permission on each press.
    void begin(Context owner,Reply reply) {
        Context app=owner.getApplicationContext();
        // Cold unpack and model startup must never swallow the first words.
        DECODE.execute(()->{
            try{if(!cancelled)load(app);}catch(Exception | LinkageError ignored){}
            finally{expire();}
        });
        RECORD.execute(()->{
            byte[] pcm=new byte[PCM_LIMIT];
            int bytes=0;
            AudioRecord recorder=null;
            boolean failed=false;
            try{
                if(!released){
                    int buffer=AudioRecord.getMinBufferSize(RATE,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
                    if(buffer<=0)throw new IOException();
                    recorder=new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,RATE,
                        AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT,Math.max(buffer,6400));
                    if(!released){
                        recorder.startRecording();
                        if(recorder.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)throw new IOException();
                        // A blocking read can keep holding the microphone on pause
                        // if a vendor audio driver stops delivering buffers.
                        while(!released && bytes<pcm.length){
                            int n=recorder.read(pcm,bytes,Math.min(1280,pcm.length-bytes),AudioRecord.READ_NON_BLOCKING);
                            if(n<0)throw new IOException();
                            if(n==0)SystemClock.sleep(12);
                            bytes+=n;
                        }
                    }
                }
            }catch(Exception badInput){
                failed=true;
            }finally{
                if(recorder!=null)try{recorder.release();}catch(RuntimeException ignored){failed=true;}
            }
            if(cancelled||failed||bytes==0){
                Arrays.fill(pcm,(byte)0);
                if(!cancelled)finish(reply,null,failed?"请检查麦克风权限或是否被占用":"请按住说完再松开");
            }else decode(app,pcm,bytes,reply);
        });
    }

    /** Takes ownership of the PCM and clears it even on cancellation or failure. */
    void decode(Context app,byte[] pcm,int size,Reply reply){
        // A full buffer may omit the end of the sentence. Don't recognize or
        // send a partial command, even if release raced the main-thread timer.
        if(size>=PCM_LIMIT){
            Arrays.fill(pcm,(byte)0);
            finish(reply,null,TOO_LONG);
            return;
        }
        DECODE.execute(()->{
            byte[] part=new byte[4000];
            String text=null, problem=null;
            try{
                if(cancelled)return;
                load(app);
                if(cancelled)return;
                StringBuilder line=new StringBuilder();
                try(Recognizer rec=new Recognizer(model,(float)RATE)){
                    for(int i=0;i<size&&!cancelled;i+=part.length){
                        int n=Math.min(part.length,size-i);
                        System.arraycopy(pcm,i,part,0,n);
                        if(rec.acceptWaveForm(part,n))line.append(sentence(rec.getResult()));
                    }
                    if(cancelled)return;
                    line.append(sentence(rec.getFinalResult()));
                }
                text=line.toString();
                if(text.isEmpty())problem="没有听清，请再说一次";
            }catch(Exception | LinkageError unavailable) {
                problem="离线听写启动失败，请检查可用空间";
            }finally{
                Arrays.fill(part,(byte)0);
                Arrays.fill(pcm,(byte)0);
                expire();
            }
            finish(reply,text,problem);
        });
    }
    private void finish(Reply reply,String text,String problem){
        if(!cancelled)MAIN.post(()->{if(!cancelled)reply.deliver(text,problem);});
    }
    void stop(){released=true;}
    void cancel(){cancelled=true;released=true;}
}
