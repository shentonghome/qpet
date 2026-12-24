package com.qpet.mobile;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.content.Intent;
import android.net.Uri;
import android.os.Looper;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Map;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.android.controller.ServiceController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowSettings;

/** Platform lifecycle and bridge tests. The renderer itself runs in test/mobile.cjs. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk={26, 35}, qualifiers="sw390dp-w390dp-h825dp")
public final class PetSessionTest {
    private static final String SAVE = "{\"version\":1,\"state\":{\"pet\":{\"name\":\"柚子\",\"breed\":\"orange\"}}}";

    private static WebView web(View v) {
        if (v instanceof WebView) return (WebView) v;
        if (v instanceof ViewGroup) {
            ViewGroup container = (ViewGroup) v;
            for (int i=0; i<container.getChildCount(); i++) {
                WebView result = web(container.getChildAt(i));
                if (result != null) return result;
            }
        }
        return null;
    }

    private static WebResourceRequest get(String url) {
        return new WebResourceRequest() {
            @Override public Uri getUrl() { return Uri.parse(url); }
            @Override public String getMethod() { return "GET"; }
            @Override public boolean isForMainFrame() { return true; }
            @Override public boolean isRedirect() { return false; }
            @Override public boolean hasGesture() { return false; }
            @Override public Map<String,String> getRequestHeaders() { return Collections.emptyMap(); }
        };
    }

    @Test public void weatherIsOptionalAndNeverTravelsWithAnArchive() throws Exception {
        try (ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup()) {
            MainActivity a = c.get();
            WebView view = web(a.findViewById(android.R.id.content));
            PetSession.Host host = (PetSession.Host) shadowOf(view).getJavascriptInterface("QPetHost");
            assertTrue(view.getSettings().getBlockNetworkLoads());
            assertNull(shadowOf(a).getLastRequestedPermission());
            JSONObject config = new JSONObject().put("weather",new JSONObject().put("enabled",true)
                    .put("openMeteo",new JSONObject().put("city","上海"))).put("tool","hand");
            String saved = new JSONObject(SAVE).put("config",config).toString();
            host.store(saved);
            JSONObject exported = new JSONObject(PetSession.forBackup(saved));
            assertFalse(exported.getJSONObject("config").has("weather"));
            assertEquals("hand",exported.getJSONObject("config").getString("tool"));
            assertEquals(saved,host.load());
            host.locateWeather(20);
            shadowOf(Looper.getMainLooper()).idle();
            assertArrayEquals(new String[]{android.Manifest.permission.ACCESS_COARSE_LOCATION},
                    shadowOf(a).getLastRequestedPermission().requestedPermissions);
            a.onRequestPermissionsResult(WeatherLocation.PERMISSION,
                    new String[]{android.Manifest.permission.ACCESS_COARSE_LOCATION},
                    new int[]{android.content.pm.PackageManager.PERMISSION_DENIED});
            shadowOf(Looper.getMainLooper()).idle();
            assertEquals(saved,host.load());
        }
    }

    @Test public void coarseWeatherUsesOnlyKnownEndpoints() throws Exception {
        java.util.List<String> urls=new java.util.ArrayList<>();
        WeatherClient.Transport fake=url -> {
            urls.add(url);
            if(url.contains("/search?"))
                return new JSONObject().put("results",new org.json.JSONArray().put(
                        new JSONObject().put("latitude",31.2196).put("longitude",121.4531)));
            return new JSONObject().put("current",new JSONObject().put("temperature_2m",8)).put("secret","private");
        };
        JSONObject input=new JSONObject().put("city","A&redirect=https://example.org/");
        JSONObject out=WeatherClient.query(input.toString(),fake);
        assertEquals(2,urls.size());
        assertTrue(urls.get(0).startsWith("https://geocoding-api.open-meteo.com/"));
        assertFalse(urls.get(0).contains("&redirect="));
        assertTrue(urls.get(1).startsWith("https://api.open-meteo.com/v1/forecast?latitude=31.2&longitude=121.5&"));
        assertFalse(out.has("secret"));
        assertEquals(8,out.getJSONObject("current").getInt("temperature_2m"));
        try { WeatherClient.coarse(91,0); fail("out-of-range location"); }
        catch (org.json.JSONException expected) {}
    }

    @Test public void roomIsLocalAndPhoneRequiresExplicitConsent() throws Exception {
        try (ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup()) {
            MainActivity activity = c.get();
            WebView view = web(activity.findViewById(android.R.id.content));
            assertNotNull(view);
            assertEquals(LocalPages.ROOT+"welcome.html", shadowOf(view).getLastLoadedUrl());
            PetSession.Host host = (PetSession.Host) shadowOf(view).getJavascriptInterface("QPetHost");
            assertFalse(new JSONObject(host.environment()).getBoolean("tablet"));
            assertFalse(view.getSettings().getAllowFileAccess());
            assertFalse(view.getSettings().getAllowContentAccess());
            WebViewClient client = shadowOf(view).getWebViewClient();
            WebResourceResponse js = client.shouldInterceptRequest(view,get(LocalPages.ROOT+"app.js"));
            assertEquals(200,js.getStatusCode());
            assertEquals("application/javascript",js.getMimeType());
            assertTrue(js.getData().read() >= 0);
            js.getData().close();
            for (String url : new String[]{"https://example.com/renderer/app.js", "file:///data/data/qpet",
                    LocalPages.ROOT+"../outside.js", LocalPages.ROOT+"%2e%2e/secret.js"}) {
                assertTrue(client.shouldOverrideUrlLoading(view,get(url)));
                assertEquals(404,client.shouldInterceptRequest(view,get(url)).getStatusCode());
            }
            assertEquals("null", host.load());
            host.store(SAVE);
            host.store("incomplete update");
            assertEquals(SAVE, host.load());
            assertNull(shadowOf(activity).getNextStartedActivity());
            ShadowSettings.setCanDrawOverlays(false);
            host.floatPet();
            shadowOf(Looper.getMainLooper()).idle();
            assertEquals(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    shadowOf(activity).getNextStartedActivity().getAction());
            assertNull(shadowOf(activity).getNextStartedService());
            c.pause();
            assertTrue(new JSONObject(host.environment()).getBoolean("paused"));
            c.resume();
            assertFalse(new JSONObject(host.environment()).getBoolean("paused"));
        }
        try (ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup()) {
            WebView view = web(c.get().findViewById(android.R.id.content));
            assertEquals(LocalPages.ROOT+"index.html",shadowOf(view).getLastLoadedUrl());
            PetSession.Host host = (PetSession.Host) shadowOf(view).getJavascriptInterface("QPetHost");
            assertEquals(SAVE,host.load());
        }
    }

    @Test public void backupsUseLocalDocumentsAndNeverReplaceAnExistingPet() throws Exception {
        try (ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup()) {
            MainActivity a = c.get();
            WebView view = web(a.findViewById(android.R.id.content));
            PetSession.Host host = (PetSession.Host) shadowOf(view).getJavascriptInterface("QPetHost");
            host.chooseBackup(true);
            shadowOf(Looper.getMainLooper()).idle();
            assertNull(shadowOf(a).getNextStartedActivity());
            host.chooseBackup(false);
            shadowOf(Looper.getMainLooper()).idle();
            Intent open=shadowOf(a).getNextStartedActivity();
            assertEquals(Intent.ACTION_OPEN_DOCUMENT,open.getAction());
            assertTrue(open.getBooleanExtra(Intent.EXTRA_LOCAL_ONLY,false));
            a.onActivityResult(BackupFiles.OPEN, MainActivity.RESULT_CANCELED, null);
            assertFalse(host.restore("bad"));
            assertTrue(host.restore(SAVE));
            assertFalse(host.restore(SAVE.replace("柚子","小月")));
            assertEquals(SAVE, host.load());
            host.chooseBackup(false);
            shadowOf(Looper.getMainLooper()).idle();
            assertNull(shadowOf(a).getNextStartedActivity());
            host.chooseBackup(true);
            shadowOf(Looper.getMainLooper()).idle();
            Intent create=shadowOf(a).getNextStartedActivity();
            assertEquals(Intent.ACTION_CREATE_DOCUMENT,create.getAction());
            assertEquals("application/json",create.getType());
            assertTrue(create.getStringExtra(Intent.EXTRA_TITLE).endsWith(".json"));
            byte[] bytes=SAVE.getBytes(StandardCharsets.UTF_8);
            assertArrayEquals(bytes, BackupFiles.read(new ByteArrayInputStream(bytes)));
            for (int n : new int[]{0, 4*1024*1024+1}) {
                try {
                    BackupFiles.read(new ByteArrayInputStream(new byte[n]));
                    fail("Invalid document length accepted");
                } catch (IOException expected) { /* size limit */ }
            }
        }
    }

    @Test @Config(qualifiers="sw800dp-w1100dp-h800dp")
    public void tabletAsksFirstThenMovesOneViewBackAndForth() throws Exception { checkTransfer(true); }

    @Test public void phoneUsesSameSingleSession() throws Exception { checkTransfer(false); }

    private void checkTransfer(boolean tablet) throws Exception {
        try (ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup()) {
            MainActivity activity = c.get();
            View content = activity.findViewById(android.R.id.content);
            WebView view = web(content);
            PetSession.Host host = (PetSession.Host) shadowOf(view).getJavascriptInterface("QPetHost");
            assertEquals(tablet,new JSONObject(host.environment()).getBoolean("tablet"));
            host.store(SAVE);
            assertNull(shadowOf(activity).getNextStartedActivity());
            ShadowSettings.setCanDrawOverlays(false);
            activity.requestFloating();
            assertEquals(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    shadowOf(activity).getNextStartedActivity().getAction());
            c.pause().resume();
            assertSame(view,web(content));
            assertFalse(new JSONObject(host.environment()).getBoolean("floating"));
            ShadowSettings.setCanDrawOverlays(true);
            activity.requestFloating();
            Intent intent = shadowOf(activity).getNextStartedService();
            assertEquals(PetOverlayService.class.getName(),intent.getComponent().getClassName());
            ServiceController<PetOverlayService> service = Robolectric.buildService(PetOverlayService.class,intent)
                    .create().startCommand(0,1);
            c.pause();
            assertTrue(new JSONObject(host.environment()).getBoolean("floating"));
            assertNull(web(content));
            assertTrue(view.getParent() instanceof ViewGroup);
            assertFalse(new JSONObject(host.environment()).getBoolean("large"));
            host.resizePet();
            shadowOf(Looper.getMainLooper()).idle();
            assertTrue(new JSONObject(host.environment()).getBoolean("large"));
            service.get().beginDrag();
            service.get().dragBy(-1800, 0);
            service.get().endDrag(true);
            assertEquals("left",new JSONObject(host.environment()).getString("docked"));
            service.get().notice();
            service.get().undock();
            assertTrue(new JSONObject(host.environment()).isNull("docked"));
            c.resume();
            service.destroy();
            assertSame(view,web(content));
            assertFalse(new JSONObject(host.environment()).getBoolean("floating"));
            assertEquals(SAVE,host.load());
        }
    }
}
