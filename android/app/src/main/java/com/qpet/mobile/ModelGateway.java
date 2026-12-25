package com.qpet.mobile;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import javax.net.ssl.HttpsURLConnection;

/** The WebView has no network access. Only this transport knows the endpoint
 * and saved credential. Neither is part of a shareable pet snapshot. */
final class ModelGateway {
    interface Transport {
        JSONObject post(URI destination,String key,byte[] body) throws Exception;
    }

    private final RoomVault vault;
    private final SharedPreferences prefs;
    private final ModelUsage usage;
    private final Transport transport;
    private JSONObject settings;
    private int generation;
    private boolean busy;
    private final ArrayDeque<Long> sent = new ArrayDeque<>();

    ModelGateway(Context context,RoomVault vault,Transport transport) {
        this.vault=vault;
        prefs=context.getSharedPreferences("mind",Context.MODE_PRIVATE);
        usage=new ModelUsage(context);
        this.transport=transport;
        try {
            String sealed=prefs.getString("connection",null);
            if(sealed!=null&&sealed.startsWith("room1.")) settings=new JSONObject(vault.open(sealed));
        } catch(Exception ignored) { /* Leave the unreadable credential untouched. */ }
        if(settings==null)settings=new JSONObject();
    }

    private static int number(JSONObject data,String name,int fallback,int min,int max) {
        return Math.max(min,Math.min(max,data.optInt(name,fallback)));
    }

    private static URI endpoint(String base) throws Exception {
        URI url=new URI(base);
        if(!"https".equalsIgnoreCase(url.getScheme())||url.getHost()==null||
                url.getUserInfo()!=null||url.getRawFragment()!=null||url.getRawQuery()!=null||
                url.getPort()>65535||url.getPort()==0||base.length()>300)throw new IllegalArgumentException();
        return new URI(base.endsWith("/chat/completions")?base:base+"/chat/completions");
    }

    private static JSONObject failed(String message) {
        JSONObject result=new JSONObject();
        try{result.put("error",message);}catch(Exception ignored){}
        return result;
    }

    synchronized String config() {
        try {
            return new JSONObject().put("llm",new JSONObject()
                    .put("enabled",settings.optBoolean("enabled"))
                    .put("configured",settings.optBoolean("configured")||prefs.contains("connection")&&settings.length()==0)
                    .put("model",settings.optString("model","gpt-4o-mini"))
                    .put("baseUrl",settings.optString("baseUrl","https://api.openai.com/v1"))
                    .put("contextSize",settings.optInt("contextSize",8192)))
                .put("hasKey",!settings.optString("key").isEmpty())
                .put("autonomySeconds",settings.optInt("autonomySeconds",45))
                .put("sleepAutonomyMinutes",settings.optInt("sleepAutonomyMinutes",45)).toString();
        } catch(Exception ignored){return "{}";}
    }

    synchronized String configure(String text) {
        if(text==null||text.length()>12000)return failed("模型配置过长").toString();
        try {
            JSONObject patch=new JSONObject(text), l=patch.getJSONObject("llm");
            String base=l.optString("baseUrl").trim().replaceAll("/+$","");
            String name=l.optString("model").trim();
            boolean enabled=l.optBoolean("enabled");
            if(enabled||!base.isEmpty())endpoint(base);
            if(name.length()>120||enabled&&name.isEmpty())return failed("请检查模型名").toString();
            String old=settings.optString("key","");
            boolean changed=!base.equals(settings.optString("baseUrl","https://api.openai.com/v1"));
            if(changed&&!old.isEmpty()&&!patch.has("modelKey"))
                return failed("更改服务地址时请重填或清除密钥").toString();
            String key=patch.optString("modelKey",old).trim();
            if(key.contains("\n")||key.contains("\r"))return failed("密钥格式不正确").toString();
            boolean configured=settings.optBoolean("configured")||enabled||!key.isEmpty()||changed||
                    !name.equals(settings.optString("model","gpt-4o-mini"));
            JSONObject next=new JSONObject().put("enabled",enabled).put("baseUrl",base).put("key",key)
                .put("model",name).put("configured",configured)
                .put("contextSize",number(l,"contextSize",8192,2048,128000))
                .put("autonomySeconds",number(patch,"autonomySeconds",45,15,600))
                .put("sleepAutonomyMinutes",number(patch,"sleepAutonomyMinutes",45,0,480));
            if(!next.toString().equals(settings.toString())){
                if(!prefs.edit().putString("connection",vault.seal(next.toString())).commit())
                    return failed("无法保存模型配置").toString();
                settings=next;
                generation++;
            }
            return config();
        } catch(IllegalArgumentException|java.net.URISyntaxException badAddress){
            return failed("请使用不含参数和密码的 HTTPS 服务地址").toString();
        } catch(Exception ignored){return failed("模型配置未能安全保存").toString();}
    }

    JSONObject history() {
        return usage.read();
    }

    JSONObject call(String text) {
        JSONObject cfg;
        int version;
        long time=System.currentTimeMillis();
        synchronized(this) {
            if(!settings.optBoolean("enabled")||text==null||text.length()>40000)return failed("未连接");
            while(!sent.isEmpty()&&(time-sent.peek()>=3600000||time<sent.peek()))sent.remove();
            if(busy||sent.size()>=120||!sent.isEmpty()&&time-sent.peekLast()<1200)return failed("请稍后再试");
            cfg=settings;
            version=generation;
            busy=true;
        }
        String kind="awake";
        JSONObject measured=null;
        boolean started=false;
        try {
            JSONObject req=new JSONObject(text);
            kind=req.optString("kind");
            if(!"chat".equals(kind)&&!"awake".equals(kind)&&!"sleep".equals(kind)&&!"test".equals(kind))return failed("请求无效");
            JSONArray messages=req.getJSONArray("messages");
            if(messages.length()==0||messages.length()>12)return failed("消息数量无效");
            JSONObject json=new JSONObject().put("model",cfg.getString("model")).put("messages",messages)
                .put("max_tokens","test".equals(kind)?64:384).put("stream",false);
            URI dest=endpoint(cfg.getString("baseUrl"));
            synchronized(this){
                if(version!=generation)return failed("设置已更改");
                sent.add(time);
                started=true;
            }
            JSONObject answer=transport.post(dest,cfg.optString("key",""),json.toString().getBytes(StandardCharsets.UTF_8));
            measured=answer.optJSONObject("usage");
            if(answer.has("http"))return failed("HTTP "+answer.getInt("http"));
            String content=answer.getJSONArray("choices").getJSONObject(0).getJSONObject("message").getString("content").trim();
            synchronized(this) {
                if(version!=generation)return failed("设置已更改");
            }
            if(content.isEmpty()||"null".equals(content)||content.length()>12000)return failed("回复不可用");
            return new JSONObject().put("ok",true).put("content",content);
        }catch(SocketTimeoutException timeout){return failed("连接超时");}
        catch(Exception ignored){return failed("连接失败或回复格式不符");}
        finally{
            if(started)usage.record(time,cfg,kind,measured);
            synchronized(this){busy=false;}
        }
    }

    static JSONObject post(URI destination,String key,byte[] body) throws Exception {
        HttpsURLConnection http=(HttpsURLConnection)destination.toURL().openConnection();
        try {
            http.setConnectTimeout(8500);
            http.setReadTimeout(18000);
            http.setInstanceFollowRedirects(false);
            http.setUseCaches(false);
            http.setRequestMethod("POST");
            http.setRequestProperty("Content-Type","application/json; charset=utf-8");
            if(!key.isEmpty())http.setRequestProperty("Authorization","Bearer "+key);
            http.setDoOutput(true);
            http.setFixedLengthStreamingMode(body.length);
            try(OutputStream stream=http.getOutputStream()){stream.write(body);}
            int code=http.getResponseCode();
            if(code<200||code>=300)return new JSONObject().put("http",code);
            try(InputStream input=http.getInputStream();ByteArrayOutputStream buffer=new ByteArrayOutputStream()){
                byte[] block=new byte[8192];
                for(int n;(n=input.read(block))!=-1;){
                    if(n+buffer.size()>512*1024)throw new java.io.IOException();
                    buffer.write(block,0,n);
                }
                return new JSONObject(buffer.toString("UTF-8"));
            }
        }finally{http.disconnect();}
    }
}
