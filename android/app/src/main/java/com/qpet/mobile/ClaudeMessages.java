package com.qpet.mobile;

import org.json.JSONObject;
import org.json.JSONArray;

/** Convert the single validated companion plan into native Messages blocks.
 * No provider-supplied command names or executable arguments are forwarded. */
final class ClaudeMessages {
    private ClaudeMessages() {}

    static JSONObject request(JSONObject cfg,String kind,JSONArray messages,int limit)throws Exception{
        StringBuilder system=new StringBuilder();
        JSONArray dialog=new JSONArray();
        for(int i=0;i<messages.length();i++){
            JSONObject msg=messages.getJSONObject(i);
            String role=msg.getString("role"),text=msg.getString("content").trim();
            if(text.isEmpty())continue;
            if("system".equals(role)||"developer".equals(role)){
                if(system.length()>0)system.append("\n\n");
                system.append(text);
            }else if("user".equals(role)||"assistant".equals(role)){
                dialog.put(new JSONObject().put("role",role).put("content",text));
            }
        }
        if(dialog.length()==0)throw new IllegalArgumentException();
        JSONObject body=new JSONObject().put("model",cfg.getString("model")).put("messages",dialog)
                .put("max_tokens",limit).put("stream",false);
        if(system.length()>0)body.put("system",system.toString());
        if("chat".equals(kind)||"awake".equals(kind)){
            JSONObject props=new JSONObject();
            for(String key:new String[]{"reply","goal","intent","watch","wish","revisit","occasionTiming"})
                props.put(key,new JSONObject().put("type","string"));
            props.put("destination",new JSONObject().put("type","integer"));
            props.put("next_think_seconds",new JSONObject().put("type","number"));
            props.put("steps",new JSONObject().put("type","array").put("items",new JSONObject().put("type","object")));
            JSONObject schema=new JSONObject().put("type","object").put("properties",props)
                    .put("required",new JSONArray().put("steps"));
            body.put("tools",new JSONArray().put(new JSONObject().put("name","pet_plan")
                    .put("description","Propose one companion plan using the supplied action list and language.")
                    .put("input_schema",schema)));
            body.put("tool_choice",new JSONObject().put("type","auto").put("disable_parallel_tool_use",true));
        }
        return body;
    }

    static JSONObject result(JSONObject raw)throws Exception{
        JSONObject answer=new JSONObject();
        JSONArray blocks=raw.optJSONArray("content");
        StringBuilder text=new StringBuilder();
        JSONObject plan=null;
        for(int i=0;blocks!=null&&i<blocks.length();i++){
            JSONObject part=blocks.getJSONObject(i);
            if("text".equals(part.optString("type")))text.append(part.optString("text")).append("\n");
            if("tool_use".equals(part.optString("type"))&&"pet_plan".equals(part.optString("name"))&&plan==null)
                plan=part.optJSONObject("input");
        }
        String response=plan==null?text.toString().trim():plan.toString();
        answer.put("choices",new JSONArray().put(new JSONObject().put("message",new JSONObject().put("content",response))));
        JSONObject stats=raw.optJSONObject("usage");
        if(stats!=null){
            int cached=stats.optInt("cache_read_input_tokens");
            int in=stats.optInt("input_tokens")+cached+stats.optInt("cache_creation_input_tokens");
            int out=stats.optInt("output_tokens");
            answer.put("usage",new JSONObject().put("prompt_tokens",in).put("completion_tokens",out)
                    .put("total_tokens",in+out).put("prompt_tokens_details",new JSONObject().put("cached_tokens",cached)));
        }
        return answer;
    }
}
