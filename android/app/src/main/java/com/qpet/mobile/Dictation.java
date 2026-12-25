package com.qpet.mobile;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** A single on-device transcript. The renderer commits on release only. */
final class Dictation {
    static final int PERMISSION=784;
    private final MainActivity owner;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private SpeechRecognizer engine;
    private int current;
    private boolean listening,processing;
    private final Runnable deadline=()->finish(null,"听写已结束，请再试一次");

    Dictation(MainActivity owner){this.owner=owner;}

    void request(int id,String tag){
        cancel();
        current=id;
        if(!owner.isVisible()||Build.VERSION.SDK_INT<31){
            finish(null,"本机听写不可用，请用键盘输入");return;
        }
        try{
            if(!SpeechRecognizer.isOnDeviceRecognitionAvailable(owner)){
                finish(null,"未发现本机听写服务，可使用输入法听写");return;
            }
            if(owner.checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
                // A system permission sheet ends the original press. Never
                // start listening after the user has already lifted a finger.
                finish(null,"授权后请重新按住说话");
                owner.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},PERMISSION);
                return;
            }
            engine=SpeechRecognizer.createOnDeviceSpeechRecognizer(owner);
            Locale locale=Locale.forLanguageTag(tag);
            String lang=locale.getLanguage().isEmpty()?Locale.getDefault().toLanguageTag():locale.toLanguageTag();
            Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE,lang)
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1)
                .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
            handler.postDelayed(deadline,18000);
            if(Build.VERSION.SDK_INT>=33)checkLanguage(id,intent,lang);
            else start(id,intent);
        }catch(RuntimeException ignored){finish(null,"本机听写暂时不可用");}
    }

    static boolean supports(List<String> installed,String lang){
        Locale want=Locale.forLanguageTag(lang);
        for(String tag:installed){
            Locale match=Locale.forLanguageTag(tag.replace('_','-'));
            if(match.getLanguage().equals(want.getLanguage())&&
                (match.getCountry().isEmpty()||want.getCountry().isEmpty()||match.getCountry().equals(want.getCountry())))return true;
        }
        return false;
    }

    @android.annotation.TargetApi(33)
    private void checkLanguage(int id,Intent intent,String tag){
        engine.checkRecognitionSupport(intent,owner.getMainExecutor(),new RecognitionSupportCallback(){
            public void onSupportResult(RecognitionSupport result){
                if(id!=current)return;
                if(!supports(result.getInstalledOnDeviceLanguages(),tag)){
                    finish(null,"缺少当前语言的语音包，请用键盘输入");return;
                }
                start(id,intent);
            }
            public void onError(int code){
                // Some installed local providers implement recognition but do
                // not expose the language list. Keep the on-device engine.
                if(id==current)start(id,intent);
            }
        });
    }

    private void start(int id,Intent intent){
        if(current!=id||engine==null||!owner.isVisible())return;
        try{
            engine.setRecognitionListener(new RecognitionListener(){
                public void onReadyForSpeech(Bundle params){}
                public void onBeginningOfSpeech(){}
                public void onRmsChanged(float rms){}
                public void onBufferReceived(byte[] bytes){}
                public void onEndOfSpeech(){if(current==id){listening=false;processing=true;}}
                public void onPartialResults(Bundle results){}
                public void onEvent(int event,Bundle extras){}
                public void onError(int error){
                    if(current!=id)return;
                    finish(null,error==SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS?
                        "未获得录音权限，可继续打字":"没有听清，请再试试或用键盘输入");
                }
                public void onResults(Bundle results){
                    if(current!=id)return;
                    ArrayList<String> words=results==null?null:results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if(words==null||words.isEmpty())finish(null,"没有听清，请再说一次");
                    else finish(words.get(0),null);
                }
            });
            listening=true;
            engine.startListening(intent);
        }catch(RuntimeException ignored){finish(null,"本机听写暂时不可用");}
    }

    void stop(){
        if(current==0||processing)return;
        if(!listening){finish(null,"请按住说完再松开");return;}
        try{engine.stopListening();listening=false;}
        catch(RuntimeException ignored){cancel();}
    }
    void cancel(){if(current!=0)finish(null,null);}
    private void finish(String text,String error){
        int id=current;
        current=0;
        handler.removeCallbacks(deadline);
        if(engine!=null){
            try{if(listening)engine.cancel();}catch(RuntimeException ignored){}
            try{engine.destroy();}catch(RuntimeException ignored){}
            engine=null;
        }
        listening=processing=false;
        try{
            JSONObject answer=new JSONObject().put("text",text).put("error",error);
            PetSession.get(owner).hostResult(id,answer);
        }catch(Exception ignored){}
    }
}
