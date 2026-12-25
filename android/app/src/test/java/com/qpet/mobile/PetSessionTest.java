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
    @Test public void dictationDoesNotChooseAnUnrelatedLanguage(){
        assertTrue(Dictation.supports(java.util.Arrays.asList("en","zh_Hans_CN"),"zh-CN"));
        assertFalse(Dictation.supports(java.util.Arrays.asList("en","ja-JP"),"zh-CN"));
    }
    private RoomVault vault;
    @org.junit.Before public void installVault() throws Exception {
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        vault=new RoomVault(javax.crypto.KeyGenerator.getInstance("AES").generateKey());
        app.session=new PetSession(app,vault);
    }
    @Test public void testRosterRequiresAuthenticationAndIsNeverThePlayerSave() throws Exception {
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        PetSession.Host host=app.session.new Host();
        assertTrue(host.commitHome(SAVE));
        assertFalse(host.storeAdmin(SAVE,true));
        assertEquals("",host.loadAdmin());
        AdminRoom gate=new AdminRoom(app,vault);
        for(int n=0;n<4;n++)assertEquals("password",gate.enter("invalid"));
        assertEquals("wait",gate.enter("invalid"));
        assertEquals("wait",gate.enter("invalid"));
        gate.leave();
        assertFalse(gate.save(SAVE,true));
        assertEquals(SAVE,host.load());
        // Isolated fixture. It is unrelated to the maintainer's verifier.
        byte[] salt=new byte[16];
        new java.security.SecureRandom().nextBytes(salt);
        String sample="ABCDEFGHJKLMNPQRSTUVWXYZ";
        byte[] proof=javax.crypto.SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
            .generateSecret(new javax.crypto.spec.PBEKeySpec(sample.toCharArray(),salt,600000,256)).getEncoded();
        JSONObject params=new JSONObject().put("iterations",600000)
            .put("salt",android.util.Base64.encodeToString(salt,android.util.Base64.NO_WRAP))
            .put("digest",android.util.Base64.encodeToString(proof,android.util.Base64.NO_WRAP));
        assertTrue(AdminRoom.matches("abcd-efgh-jklm-npqr-stuv-wxyz",params));
        assertFalse(AdminRoom.matches("ABCD-EFGH-JKLM-NPQR-STUV-WXY2",params));
    }

    @Test public void neitherLateSavesNorRecoveryUndoAnAdoption() throws Exception {
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        android.content.SharedPreferences prefs=app.getSharedPreferences("companions",0);
        PetSession.Host host=app.session.new Host();
        assertTrue(host.commitHome(SAVE));
        assertEquals(SAVE,vault.open(prefs.getString("previous","")));
        assertFalse(host.store(SAVE.replace("orange","british")));
        JSONObject home=new JSONObject(SAVE);
        JSONObject tutu=new JSONObject(SAVE.replace("orange","siamese")).getJSONObject("state");
        home.put("companions",new JSONObject().put("siamese",new JSONObject().put("petState",tutu)));
        home.put("keeper",new JSONObject().put("slots",new org.json.JSONArray("[\"orange\",null,\"siamese\"]")));
        String both=home.toString();
        assertTrue(host.commitHome(both));
        assertFalse(host.store(SAVE));
        assertFalse(host.commitHome(SAVE));
        assertFalse(host.restore(SAVE));
        home.getJSONObject("keeper").put("slots",new org.json.JSONArray("[\"siamese\",null,\"orange\"]"));
        assertFalse(host.store(home.toString()));
        assertEquals(both,host.load());
        prefs.edit().putString("session","room1.incomplete").commit();
        assertEquals(both,new PetSession(app,vault).new Host().load());
    }

    @Test public void encryptedRestartAndRecovery() throws Exception {
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        android.content.SharedPreferences prefs=app.getSharedPreferences("companions",0);
        prefs.edit().putString("session",SAVE).commit();
        PetSession session=new PetSession(app,vault);
        assertEquals(SAVE,session.new Host().load());
        String newer=SAVE.replace("柚子","杨桃");
        session.new Host().store(newer);
        String disk=prefs.getString("session","");
        assertTrue(disk.startsWith("room1."));
        assertFalse(disk.contains("杨桃"));
        assertEquals(newer,new PetSession(app,vault).new Host().load());
        prefs.edit().putString("session","room1.incomplete").commit();
        assertEquals(SAVE,new PetSession(app,vault).new Host().load());
    }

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

    @Test public void releasesArePinnedAndRequireASignedUpdate() throws Exception {
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        ReleaseClient client=new ReleaseClient(app);
        assertEquals(501,ReleaseClient.number("0.5.1"));
        assertThrows(IOException.class,()->ReleaseClient.number("0.5.1-beta"));
        assertThrows(IOException.class,()->ReleaseClient.number("00.5.1"));
        assertTrue(ReleaseClient.host(new java.net.URL("https://github.com/releases")));
        assertFalse(ReleaseClient.host(new java.net.URL("https://github.com.example.org")));
        assertFalse(ReleaseClient.host(new java.net.URL("http://github.com")));
        assertFalse(ReleaseClient.host(new java.net.URL("https://me@github.com")));
        JSONObject listing=new JSONObject().put("tag_name","v0.5.1").put("draft",false).put("prerelease",false);
        assertTrue(client.parse(listing,"0.6.0").getBoolean("latest"));
        org.json.JSONArray files=new org.json.JSONArray();
        listing.put("assets",files);
        for(String name:new String[]{"QPet-0.5.1-android.apk","SHA256SUMS.txt","SHA256SUMS.txt.sig"}){
            files.put(new JSONObject().put("name",name).put("size",829).put("state","uploaded")
                .put("digest","sha256:"+ReleaseClient.hex(new byte[32]))
                .put("browser_download_url",ReleaseClient.REPO+"/releases/download/v0.5.1/"+name));
        }
        assertEquals("QPet-0.5.1-android.apk",client.parse(listing,"0.5.0").getString("file"));
        assertFalse(client.canInstall());
        assertThrows(IOException.class,client::install);
        files.getJSONObject(0).put("browser_download_url","https://example.org/other.apk");
        assertThrows(IOException.class,()->client.parse(listing,"0.5.0"));
        String pem;
        try (java.io.InputStream in=app.getAssets().open("assets/release-public.pem")){
            pem=new java.util.Scanner(in,"UTF-8").useDelimiter("\\A").next();
        }
        assertFalse(ReleaseClient.pinned(pem,"0.5.1",new byte[64],new byte[384]));
        assertThrows(IOException.class,()->client.parse(listing.put("draft",true),"0.6.0"));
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
            assertTrue(view.getSettings().getUseWideViewPort());
            assertFalse(view.getSettings().getLoadWithOverviewMode());
            assertFalse(view.getSettings().supportZoom());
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
            // A visible overlay still belongs to the locked phone. Waking
            // the display before unlocking must not resume surprises.
            android.os.PowerManager power=activity.getSystemService(android.os.PowerManager.class);
            android.app.KeyguardManager guard=activity.getSystemService(android.app.KeyguardManager.class);
            shadowOf(power).setIsInteractive(false);
            service.get().syncScreen();
            assertTrue(new JSONObject(host.environment()).getBoolean("locked"));
            assertTrue(new JSONObject(host.environment()).getBoolean("paused"));
            shadowOf(guard).setKeyguardLocked(true);
            shadowOf(power).setIsInteractive(true);
            service.get().syncScreen();
            assertTrue(new JSONObject(host.environment()).getBoolean("locked"));
            assertTrue(new JSONObject(host.environment()).getBoolean("paused"));
            shadowOf(guard).setKeyguardLocked(false);
            service.get().syncScreen();
            assertFalse(new JSONObject(host.environment()).getBoolean("locked"));
            assertFalse(new JSONObject(host.environment()).getBoolean("paused"));
            assertTrue(new JSONObject(host.environment()).getBoolean("focused"));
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
            for(int i=0;i<3;i++){
                assertSame(view,web(content));
                assertTrue(new JSONObject(host.environment()).getBoolean("keepFloating"));
                assertFalse(new JSONObject(host.environment()).getBoolean("floating"));
                c.pause().stop();
                assertTrue(host.environment(),new JSONObject(host.environment()).getBoolean("floating"));
                assertTrue(new JSONObject(host.environment()).getBoolean("large"));
                assertNull(web(content));
                c.restart().start().resume();
            }
            host.closePet();
            shadowOf(Looper.getMainLooper()).idle();
            assertFalse(new JSONObject(host.environment()).getBoolean("keepFloating"));
            service.destroy();
            assertSame(view,web(content));
            assertFalse(new JSONObject(host.environment()).getBoolean("floating"));
            assertEquals(SAVE,host.load());
        }
    }
}
