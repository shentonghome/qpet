package com.qpet.mobile;

import static org.junit.Assert.*;
import java.nio.charset.StandardCharsets;
import android.content.Context;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.RuntimeEnvironment;

@RunWith(RobolectricTestRunner.class)
@Config(sdk={26,35})
public final class ModelGatewayTest {
    private Context app;
    private RoomVault vault;
    private static final String TEST="{\"kind\":\"test\",\"messages\":[{\"role\":\"user\",\"content\":\"private\"}]}";
    private JSONObject settings() throws Exception{
        return new JSONObject().put("llm",new JSONObject().put("model","testing").put("enabled",true)
            .put("baseUrl","https://demo.invalid/v1/")).put("modelKey","local-secret");
    }
    @Before public void setup() throws Exception{
        app=RuntimeEnvironment.getApplication();
        vault=new RoomVault(javax.crypto.KeyGenerator.getInstance("AES").generateKey());
    }
    @Test public void secretDoesNotLeaveNativeAndOnlyMeasuredCountsGoToHistory() throws Exception {
        ModelGateway.Transport fake=(dest,key,data)->{
            assertEquals("local-secret",key);
            assertEquals("https://demo.invalid/v1/chat/completions",dest.toString());
            assertFalse(new String(data,StandardCharsets.UTF_8).contains(key));
            return new JSONObject("{\"choices\":[{\"message\":{\"content\":\"hello\"}}],"+
                "\"usage\":{\"prompt_tokens\":100,\"completion_tokens\":50,\"prompt_cache_hit_tokens\":15,\"extra\":\"private\"}}");
        };
        ModelGateway client=new ModelGateway(app,vault,fake);
        assertFalse(client.call(TEST).optBoolean("ok"));
        assertTrue(new JSONObject(client.configure(settings().toString())).getBoolean("hasKey"));
        assertFalse(client.config().contains("local-secret"));
        String disk=app.getSharedPreferences("mind",Context.MODE_PRIVATE).getString("connection","");
        assertTrue(disk.startsWith("room1."));
        assertFalse(disk.contains("local-secret"));
        client=new ModelGateway(app,vault,fake);
        assertTrue(client.call(TEST).getBoolean("ok"));
        assertFalse(client.call(TEST).optBoolean("ok"));
        JSONObject report=client.history();
        assertFalse(report.toString().contains("private"));
        JSONObject row=report.getJSONArray("rows").getJSONObject(0);
        assertEquals(150,row.getInt("total"));
        assertEquals(15,row.getInt("cached"));
    }
    @Test public void protectEndpointAndFailClosed() throws Exception {
        ModelGateway client=new ModelGateway(app,vault,(dest,key,data)->{throw new java.net.SocketTimeoutException("private");});
        JSONObject next=settings();
        assertTrue(new JSONObject(client.configure(next.toString())).getBoolean("hasKey"));
        assertEquals("连接超时",client.call(TEST).getString("error"));
        assertFalse(client.history().getJSONArray("rows").getJSONObject(0).has("total"));
        next.remove("modelKey");
        for(String host:new String[]{"https://other.invalid","http://demo.invalid","https://user@demo.invalid","https://demo.invalid?key=1"}) {
            next.getJSONObject("llm").put("baseUrl",host);
            assertTrue(new JSONObject(client.configure(next.toString())).has("error"));
        }
        next.getJSONObject("llm").put("baseUrl","https://other.invalid");
        assertFalse(new JSONObject(client.configure(next.put("modelKey","").toString())).getBoolean("hasKey"));
        next.getJSONObject("llm").put("enabled",false);
        client.configure(next.toString());
        assertFalse(client.call(TEST).optBoolean("ok"));
    }
}
