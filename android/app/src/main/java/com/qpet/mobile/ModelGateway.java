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
    // Learned capabilities apply only to this provider/model configuration.
    private boolean plainReasoning;
    private String learnedLimit;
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

    private static String choice(String value,String fallback,String... choices) {
        for(String item:choices)if(item.equals(value))return item;
        return fallback;
    }

    private static final String FREE_HOST="https://openrouter.ai/api/v1";
    private static final String FREE_MODEL="openrouter/free";

    private static URI endpoint(String base,boolean claude) throws Exception {
        URI url=new URI(base);
        if(!"https".equalsIgnoreCase(url.getScheme())||url.getHost()==null||
                url.getUserInfo()!=null||url.getRawFragment()!=null||url.getRawQuery()!=null||
                url.getPort()>65535||url.getPort()==0||base.length()>300)throw new IllegalArgumentException();
        if(claude)return new URI(base.endsWith("/messages")?base:
                base+(base.endsWith("/v1")?"/messages":"/v1/messages"));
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
                    .put("protocol",settings.optString("protocol","openai"))
                    .put("freeOnly",settings.optBoolean("freeOnly"))
                    .put("model",settings.optString("model","gpt-4o-mini"))
                    .put("baseUrl",settings.optString("baseUrl","https://api.openai.com/v1"))
                    .put("resonance",settings.optString("resonance","natural"))
                    .put("effort",settings.optString("effort","auto"))
                    .put("contextSize",settings.optInt("contextSize",8192)))
                .put("hasKey",!settings.optString("key").isEmpty())
                .put("autonomySeconds",settings.optInt("autonomySeconds",45))
                .put("sleepAutonomyMinutes",settings.optInt("sleepAutonomyMinutes",45)).toString();
        } catch(Exception ignored){return "{}";}
    }

    synchronized String configure(String text) { return configure(text,false); }

    synchronized JSONObject authorize(String key,int expected) throws Exception {
        if(generation!=expected || key==null || key.trim().length()<8 || key.length()>4096)return null;
        JSONObject patch=new JSONObject(config());
        patch.getJSONObject("llm").put("baseUrl",FREE_HOST).put("model",FREE_MODEL)
                .put("protocol","openai").put("enabled",true).put("effort","auto");
        patch.put("modelKey",key);
        return new JSONObject(configure(patch.toString(),true));
    }
    synchronized int generation(){return generation;}

    private String configure(String text,boolean authorized) {
        if(text==null||text.length()>12000)return failed("模型配置过长").toString();
        try {
            JSONObject patch=new JSONObject(text), l=patch.getJSONObject("llm");
            String base=l.optString("baseUrl").trim().replaceAll("/+$","");
            String name=l.optString("model").trim();
            boolean enabled=l.optBoolean("enabled");
            String protocol=choice(l.optString("protocol",settings.optString("protocol")),"openai","anthropic");
            boolean freeOnly=authorized||settings.optBoolean("freeOnly")&&!patch.has("modelKey");
            if(freeOnly&&(!FREE_HOST.equals(base)||!FREE_MODEL.equals(name)||!"openai".equals(protocol)))
                return failed("授权的免费连接只能使用免费路由，更换服务请另填密钥").toString();
            if(enabled||!base.isEmpty())endpoint(base,"anthropic".equals(protocol));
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
                .put("protocol",protocol).put("freeOnly",freeOnly)
                .put("model",name).put("configured",configured)
                .put("resonance",choice(l.optString("resonance",settings.optString("resonance")),"natural","light","deep"))
                .put("effort",choice(l.optString("effort",settings.optString("effort")),"auto","default","none","low","medium","high"))
                .put("contextSize",number(l,"contextSize",8192,2048,128000))
                .put("autonomySeconds",number(patch,"autonomySeconds",45,15,600))
                .put("sleepAutonomyMinutes",number(patch,"sleepAutonomyMinutes",45,0,480));
            if(!next.toString().equals(settings.toString())){
                if(!prefs.edit().putString("connection",vault.seal(next.toString())).commit())
                    return failed("无法保存模型配置").toString();
                settings=next;
                generation++;
                plainReasoning=false;
                learnedLimit=null;
            }
            return config();
        } catch(IllegalArgumentException|java.net.URISyntaxException badAddress){
            return failed("请使用不含参数和密码的 HTTPS 服务地址").toString();
        } catch(Exception ignored){return failed("模型配置未能安全保存").toString();}
    }

    JSONObject history() {
        return usage.read();
    }

    // A page can suggest generation controls, never headers, URLs, model IDs
    // or arbitrary API fields. Old WebViews keep the original token limits.
    private static JSONObject payload(JSONObject req,JSONObject cfg,String kind,JSONArray messages,
                                      String limitName,boolean plain) throws Exception {
        int max=Math.min(4096,cfg.optInt("contextSize",8192)/2);
        int limit=number(req,"limit","test".equals(kind)?64:384,32,max);
        if("anthropic".equals(cfg.optString("protocol"))){
            JSONObject body=ClaudeMessages.request(cfg,kind,messages,limit);
            JSONObject options=plain?null:req.optJSONObject("options");
            JSONObject thinking=options==null?null:options.optJSONObject("thinking");
            if(thinking!=null&&cfg.optString("model").matches("(?i)deepseek-(?:flash|v4-).*")
                    &&"api.deepseek.com".equalsIgnoreCase(endpoint(cfg.getString("baseUrl"),true).getHost())){
                String mode=choice(thinking.optString("type"),"","disabled","enabled");
                if(!mode.isEmpty())body.put("thinking",new JSONObject().put("type",mode));
                String effort=choice(options.optString("reasoning_effort"),"","low","high");
                if("enabled".equals(mode)&&!effort.isEmpty())
                    body.put("output_config",new JSONObject().put("effort",effort));
            }
            return body;
        }
        JSONObject body=new JSONObject().put("model",cfg.getString("model")).put("messages",messages)
                .put(limitName,limit).put("stream",false);
        if(!plain) {
            JSONObject options=req.optJSONObject("options");
            if(options!=null) {
                String effort=choice(options.optString("reasoning_effort"),"", "none","low","medium","high");
                if(!effort.isEmpty())body.put("reasoning_effort",effort);
                if(options.opt("enable_thinking") instanceof Boolean)
                    body.put("enable_thinking",options.getBoolean("enable_thinking"));
                JSONObject thinking=options.optJSONObject("thinking");
                if(thinking!=null) {
                    String mode=choice(thinking.optString("type"),"","disabled","enabled");
                    if(!mode.isEmpty())body.put("thinking",new JSONObject().put("type",mode));
                }
            }
        }
        return body;
    }

    JSONObject call(String text) {
        JSONObject cfg;
        int version;
        boolean plain;
        String limitName;
        long time=System.currentTimeMillis();
        synchronized(this) {
            if(!settings.optBoolean("enabled")||text==null||text.length()>40000)return failed("未连接");
            while(!sent.isEmpty()&&(time-sent.peek()>=3600000||time<sent.peek()))sent.remove();
            if(busy||sent.size()>=120||!sent.isEmpty()&&time-sent.peekLast()<1200)return failed("请稍后再试");
            cfg=settings;
            version=generation;
            plain=plainReasoning;
            limitName=learnedLimit;
            busy=true;
        }
        String kind="awake";
        try {
            JSONObject req=new JSONObject(text);
            kind=req.optString("kind");
            if(!"chat".equals(kind)&&!"awake".equals(kind)&&!"sleep".equals(kind)&&!"test".equals(kind))return failed("请求无效");
            JSONArray messages=req.getJSONArray("messages");
            if(messages.length()==0||messages.length()>12)return failed("消息数量无效");
            if(limitName==null)limitName=req.optBoolean("modern")?"max_completion_tokens":"max_tokens";
            boolean claude="anthropic".equals(cfg.optString("protocol"));
            if(cfg.optBoolean("freeOnly")&&(claude||!FREE_HOST.equals(cfg.getString("baseUrl"))||
                    !FREE_MODEL.equals(cfg.getString("model"))))return failed("连接已取消");
            URI dest=endpoint(cfg.getString("baseUrl"),claude);
            for(int pass=0;pass<2;pass++){
                JSONObject json=payload(req,cfg,kind,messages,limitName,plain);
                long stamp=System.currentTimeMillis();
                synchronized(this){
                    if(version!=generation)return failed("设置已更改");
                    if(sent.size()>=120)return failed("请稍后再试");
                    sent.add(stamp);
                }
                JSONObject answer=null;
                try {
                    answer=transport.post(dest,cfg.optString("key",""),json.toString().getBytes(StandardCharsets.UTF_8));
                    if(claude&&!answer.has("http"))answer=ClaudeMessages.result(answer);
                } finally {
                    usage.record(stamp,cfg,kind,answer==null?null:answer.optJSONObject("usage"));
                }
                synchronized(this) {
                    if(version!=generation)return failed("设置已更改");
                }
                if(answer.has("http")){
                    int status=answer.getInt("http");
                    // Retry only a named unsupported generation parameter. A
                    // timeout, auth failure or rate limit must never be replayed.
                    if(!claude&&pass==0&&(status==400||status==422)) {
                        String rejected=answer.optString("unsupported");
                        if(limitName.equals(rejected)){
                            limitName="max_tokens".equals(limitName)?"max_completion_tokens":"max_tokens";
                            continue;
                        }
                        if(("reasoning_effort".equals(rejected)||"thinking".equals(rejected)||
                                "enable_thinking".equals(rejected))&&json.has(rejected)) {
                            plain=true;
                            continue;
                        }
                    }
                    return failed("HTTP "+status);
                }
                String content=answer.getJSONArray("choices").getJSONObject(0).getJSONObject("message").getString("content").trim();
                if(content.isEmpty()||"null".equals(content)||content.length()>12000)return failed("回复不可用");
                synchronized(this) {
                    if(version!=generation)return failed("设置已更改");
                    if(pass>0){ plainReasoning=plain; learnedLimit=limitName; }
                }
                return new JSONObject().put("ok",true).put("content",content);
            }
            return failed("回复不可用");
        }catch(SocketTimeoutException timeout){return failed("连接超时");}
        catch(Exception ignored){return failed("连接失败或回复格式不符");}
        finally{
            synchronized(this){busy=false;}
        }
    }

    // Do not forward raw endpoint errors to the WebView or usage history.
    static String rejectedOption(InputStream stream) {
        if(stream==null)return "";
        try(InputStream in=stream; ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
            byte[] buffer=new byte[1024];
            for(int n;(n=in.read(buffer))!=-1;) {
                if(bytes.size()+n>8192)return "";
                bytes.write(buffer,0,n);
            }
            JSONObject error=new JSONObject(bytes.toString("UTF-8")).optJSONObject("error");
            if(error==null)return "";
            String param=error.optString("param");
            String reason=(error.optString("code")+" "+error.optString("message")).toLowerCase(java.util.Locale.ROOT);
            if(!(reason.contains("unsupported")||reason.contains("not support")||reason.contains("unknown parameter")||
                    reason.contains("unrecognized")||reason.contains("not allowed")||reason.contains("不支持")))return "";
            for(String field:new String[]{"reasoning_effort","enable_thinking","thinking","max_completion_tokens","max_tokens"}){
                if(field.equals(param)||param.startsWith(field+"."))return field;
            }
            if(reason.contains("reasoning_effort"))return "reasoning_effort";
            if(reason.contains("enable_thinking"))return "enable_thinking";
            if(reason.contains("thinking"))return "thinking";
            int legacy=reason.indexOf("max_tokens"), modern=reason.indexOf("max_completion_tokens");
            if(legacy>=0&&(modern<0||legacy<modern))return "max_tokens";
            if(modern>=0)return "max_completion_tokens";
        }catch(Exception ignored){ /* Preserve the original HTTP status. */ }
        return "";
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
            if(destination.getPath().endsWith("/messages")){
                http.setRequestProperty("anthropic-version","2023-06-01");
                if(!key.isEmpty())http.setRequestProperty("x-api-key",key);
            }else if(!key.isEmpty())http.setRequestProperty("Authorization","Bearer "+key);
            http.setDoOutput(true);
            http.setFixedLengthStreamingMode(body.length);
            try(OutputStream stream=http.getOutputStream()){stream.write(body);}
            int code=http.getResponseCode();
            if(code<200||code>=300){
                JSONObject failure=new JSONObject().put("http",code);
                if(code==400||code==422)failure.put("unsupported",rejectedOption(http.getErrorStream()));
                return failure;
            }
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
