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

    @Test public void aFullVoiceBufferIsNeverSentAsAPartialSentence(){
        assertEquals(20000,OfflineVoice.MAX_PRESS_MS);
        assertEquals(16000*2*20,OfflineVoice.PCM_LIMIT);
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        for(int n:new int[]{OfflineVoice.PCM_LIMIT,OfflineVoice.PCM_LIMIT+2}){
            byte[] pcm=new byte[n];
            java.util.Arrays.fill(pcm,(byte)7);
            java.util.List<String> responses=new java.util.ArrayList<>();
            new OfflineVoice().decode(app,pcm,n,(text,error)->{
                assertNull(text);
                responses.add(error);
            });
            shadowOf(Looper.getMainLooper()).idle();
            assertEquals(Collections.singletonList("这句话太长了，请分开说"),responses);
            assertArrayEquals(new byte[n],pcm);
            java.util.Arrays.fill(pcm,(byte)5);
            OfflineVoice cancelled=new OfflineVoice();
            cancelled.cancel();
            cancelled.decode(app,pcm,n,(text,error)->fail("cancelled audio was delivered"));
            shadowOf(Looper.getMainLooper()).idle();
            assertArrayEquals(new byte[n],pcm);
        }
    }
    @Test public void offlineWordsAreJoinedAndForeignSignalsAreOptional() throws Exception {
        assertEquals("图图你好",OfflineVoice.sentence("{\"text\":\"图 图 你 好\"}"));
        assertEquals("hello cat",OfflineVoice.sentence("{\"text\":\"hello cat\"}"));
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        assertFalse(CompanionSignals.enabled(app));
        assertFalse(app.session.listeningWindow());
        android.view.accessibility.AccessibilityEvent e=android.view.accessibility.AccessibilityEvent.obtain();
        e.setPackageName("another.app");
        e.setEventType(android.view.accessibility.AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED);
        assertEquals(2,CompanionSignals.classify(e,app.getPackageName()));
        e.setPassword(true);
        assertEquals(0,CompanionSignals.classify(e,app.getPackageName()));
        e.setPassword(false);
        if(android.os.Build.VERSION.SDK_INT>=34){
            e.setAccessibilityDataSensitive(true);
            assertEquals(0,CompanionSignals.classify(e,app.getPackageName()));
            e.setAccessibilityDataSensitive(false);
        }
        for(String excluded:new String[]{"android","com.android.systemui","com.android.permissioncontroller",
            "com.google.android.permissioncontroller",app.getPackageName()}){
            e.setPackageName(excluded);
            assertEquals(0,CompanionSignals.classify(e,app.getPackageName()));
        }
        e.setPackageName("another.app");
        e.setEventType(android.view.accessibility.AccessibilityEvent.TYPE_VIEW_CLICKED);
        e.setClassName("android.widget.Button");
        assertEquals(0,CompanionSignals.classify(e,app.getPackageName()));
        e.setClassName("android.widget.EditText");
        assertEquals(4,CompanionSignals.classify(e,app.getPackageName()));
        if(android.os.Build.VERSION.SDK_INT>=28){
            e.setEventType(android.view.accessibility.AccessibilityEvent.TYPE_VIEW_SCROLLED);
            e.setScrollDeltaY(-50);
            assertEquals(-1,CompanionSignals.classify(e,app.getPackageName()));
            e.setScrollDeltaY(0);
            assertEquals(0,CompanionSignals.classify(e,app.getPackageName()));
            e.setScrollDeltaY(50);
            assertEquals(1,CompanionSignals.classify(e,app.getPackageName()));
        }
        e.setPackageName(app.getPackageName());
        assertEquals(0,CompanionSignals.classify(e,app.getPackageName()));
    }

    @Test public void permissionSheetsAreExplicitAndNeverOverlap() {
        String microphone=android.Manifest.permission.RECORD_AUDIO;
        String location=android.Manifest.permission.ACCESS_COARSE_LOCATION;
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        shadowOf(app).denyPermissions(microphone,location);
        try(ActivityController<MainActivity> c=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity owner=c.get();
            assertNull(shadowOf(owner).getLastRequestedPermission());
            c.windowFocusChanged(true);
            assertTrue(owner.canDictate());
            assertEquals(android.content.pm.PackageManager.PERMISSION_DENIED,owner.checkSelfPermission(microphone));
            owner.dictate(111,"start:zh-CN");
            assertEquals(Dictation.PERMISSION,shadowOf(owner).getLastRequestedPermission().requestCode);
            assertFalse(owner.askPermission(location,WeatherLocation.PERMISSION));
            owner.dictate(0,"cancel");
            c.windowFocusChanged(false);
            assertFalse(owner.canDictate());
            owner.onRequestPermissionsResult(Dictation.PERMISSION,new String[]{microphone},
                    new int[]{android.content.pm.PackageManager.PERMISSION_DENIED});
            c.windowFocusChanged(true);
            owner.locateWeather(112);
            assertEquals(WeatherLocation.PERMISSION,shadowOf(owner).getLastRequestedPermission().requestCode);
            owner.onRequestPermissionsResult(WeatherLocation.PERMISSION,new String[]{location},
                    new int[]{android.content.pm.PackageManager.PERMISSION_DENIED});
            c.pause();
            assertFalse(owner.askPermission(microphone,Dictation.PERMISSION));
            c.resume();
        }
        shadowOf(app).grantPermissions(location,android.Manifest.permission.POST_NOTIFICATIONS);
        try(ActivityController<MainActivity> c=Robolectric.buildActivity(MainActivity.class).setup()){
            c.get().locateWeather(113);
            c.get().setCareNotices(114,"{\"water\":true}");
            assertNull(shadowOf(c.get()).getLastRequestedPermission());
        }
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

    @Test public void developerClearIsOwnerOnlyCancellableAndOneShot() throws Exception {
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        PetSession.Host host=app.session.new Host();
        assertTrue(host.commitHome(SAVE));
        AdminRoom gate=new AdminRoom(app,vault);
        java.util.concurrent.atomic.AtomicInteger calls=new java.util.concurrent.atomic.AtomicInteger();
        java.util.function.BooleanSupplier fakeAndroid=()->{calls.incrementAndGet();return true;};
        assertFalse(gate.maintain("arm-clear",fakeAndroid));
        // Only this in-memory gate has an authenticated fixture. No device
        // or OS clear-data operation runs in the tests.
        org.robolectric.util.ReflectionHelpers.setField(gate,"open",true);
        assertTrue(gate.save(SAVE,true));
        assertTrue(gate.maintain("arm-clear",fakeAndroid));
        assertFalse(gate.maintain("clear",fakeAndroid));
        assertTrue(gate.maintain("arm-clear",fakeAndroid));
        gate.cancelHold();
        android.os.SystemClock.sleep(2100);
        assertFalse(gate.maintain("clear",fakeAndroid));
        assertTrue(gate.maintain("arm-clear",fakeAndroid));
        android.os.SystemClock.sleep(9200);
        assertFalse(gate.maintain("clear",fakeAndroid));
        assertTrue(gate.maintain("arm-reset",fakeAndroid));
        android.os.SystemClock.sleep(2100);
        assertFalse(gate.maintain("clear",fakeAndroid));
        assertTrue(gate.maintain("arm-reset",fakeAndroid));
        android.os.SystemClock.sleep(2100);
        assertTrue(gate.maintain("reset",fakeAndroid));
        assertTrue(app.getSharedPreferences("qa-companions",0).getAll().isEmpty());
        assertFalse(gate.save(SAVE,true));
        assertEquals(SAVE,host.load());
        assertEquals(0,calls.get());
        org.robolectric.util.ReflectionHelpers.setField(gate,"open",true);
        assertTrue(gate.save(SAVE,true));
        assertTrue(gate.maintain("arm-clear",fakeAndroid));
        android.os.SystemClock.sleep(2100);
        assertTrue(gate.maintain("clear",fakeAndroid));
        assertEquals(1,calls.get());
        assertFalse(gate.maintain("arm-clear",fakeAndroid));
        assertFalse(gate.save(SAVE,true));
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

    @Test public void displayHintsAndWakefulnessBelongToTheRoom() throws Exception {
        assertEquals(90,RoomDisplay.choose(new float[]{60,120,90},true,0),.01);
        assertEquals(0,RoomDisplay.choose(new float[]{60},true,0),.01);
        assertEquals(0,RoomDisplay.choose(new float[]{60,120},false,0),.01);
        assertEquals(0,RoomDisplay.choose(new float[]{60,90},true,2),.01);
        try (ActivityController<MainActivity> c=Robolectric.buildActivity(MainActivity.class).setup()) {
            View room=((ViewGroup)c.get().findViewById(android.R.id.content)).getChildAt(0);
            assertTrue(room.getKeepScreenOn());
            PetSession.Host host=(PetSession.Host)shadowOf(web(room)).getJavascriptInterface("QPetHost");
            host.highRefresh(true);
            shadowOf(Looper.getMainLooper()).idle();
            JSONObject env=new JSONObject(host.environment());
            assertTrue(env.getInt("refreshRate")>0);
            assertTrue(env.getInt("thermal")>=0);
            c.pause();
            assertFalse(room.getKeepScreenOn());
            assertEquals(0,c.get().getWindow().getAttributes().preferredRefreshRate,.01);
            c.resume();
            assertTrue(room.getKeepScreenOn());
        }
    }

    @Test public void photoStorageIsOnlyRequestedAtTheLegacyShutter() throws Exception {
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        String permission=android.Manifest.permission.WRITE_EXTERNAL_STORAGE;
        shadowOf(app).denyPermissions(permission);
        assertThrows(IOException.class,()->PetPhotos.write(app,new byte[64]));
        assertFalse(PetPhotos.valid(new byte[]{-1,-40,-1,-39}));
        try (ActivityController<MainActivity> c=Robolectric.buildActivity(MainActivity.class).setup()) {
            MainActivity owner=c.get();
            PetSession.Host host=(PetSession.Host)shadowOf(web(owner.findViewById(android.R.id.content)))
                    .getJavascriptInterface("QPetHost");
            host.store(SAVE);
            assertNull(shadowOf(owner).getLastRequestedPermission());
            if(android.os.Build.VERSION.SDK_INT<29) {
                host.exportPhoto(304,"AA==");
                shadowOf(Looper.getMainLooper()).idle();
                assertArrayEquals(new String[]{permission},shadowOf(owner).getLastRequestedPermission().requestedPermissions);
                owner.onRequestPermissionsResult(MainActivity.SAVE_PHOTO,new String[]{permission},
                        new int[]{android.content.pm.PackageManager.PERMISSION_DENIED});
                assertTrue(owner.askPermission(android.Manifest.permission.RECORD_AUDIO,Dictation.PERMISSION));
            }
            assertEquals(SAVE,host.load());
        }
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

    @Test public void providerButtonsCanOnlyOpenBundledPages() throws Exception {
        try(ActivityController<MainActivity> c=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity activity=c.get();
            WebView view=web(activity.findViewById(android.R.id.content));
            PetSession.Host host=(PetSession.Host)shadowOf(view).getJavascriptInterface("QPetHost");
            host.store(SAVE);
            host.providerPage(1,"{\"id\":\"doubao\",\"page\":\"quota\"}");
            shadowOf(Looper.getMainLooper()).idle();
            Intent link=shadowOf(activity).getNextStartedActivity();
            assertNotNull(link);
            assertEquals(Intent.ACTION_VIEW,link.getAction());
            assertEquals("https://ark.volcengine.com/region:cn-beijing/openManagement",link.getDataString());
            host.providerPage(2,"{\"id\":\"custom\",\"page\":\"https://other.invalid\"}");
            shadowOf(Looper.getMainLooper()).idle();
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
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
            // A working CSS rule alone cannot tell us whether the appliance
            // and furniture thumbnails actually reached the Android bundle.
            String tiles=LocalPages.ROOT.replace("/renderer/","/mobile/tiles.webp");
            WebResourceResponse icons=client.shouldInterceptRequest(view,get(tiles));
            assertEquals(200,icons.getStatusCode());
            assertEquals("image/webp",icons.getMimeType());
            try(java.io.DataInputStream data=new java.io.DataInputStream(icons.getData())){
                assertEquals(0x52494646,data.readInt()); // RIFF
                assertTrue(data.readInt()!=0);
                assertEquals(0x57454250,data.readInt()); // WEBP
            }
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

    @Test public void finishingTheRoomFromRecentsKeepsTheFloatingPet() throws Exception {
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        android.content.pm.ServiceInfo info=app.getPackageManager().getServiceInfo(
                new android.content.ComponentName(app,PetOverlayService.class),0);
        assertEquals(0,info.flags & android.content.pm.ServiceInfo.FLAG_STOP_WITH_TASK);
        ShadowSettings.setCanDrawOverlays(true);
        PetSession.Host host=app.session.new Host();
        assertTrue(host.commitHome(SAVE));
        try(ActivityController<MainActivity> c=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity a=c.get();
            a.requestFloating();
            Intent intent=shadowOf(a).getNextStartedService();
            ServiceController<PetOverlayService> service=Robolectric.buildService(PetOverlayService.class,intent).create();
            assertEquals(android.app.Service.START_STICKY,service.get().onStartCommand(intent,0,1));
            c.pause().stop().restart().start().resume();
            assertFalse(new JSONObject(host.environment()).getBoolean("floating"));
            a.finish();
            c.pause().stop().destroy();
            service.get().onTaskRemoved(new Intent());
            assertTrue(new JSONObject(host.environment()).getBoolean("floating"));
            assertTrue(app.session.ready());
            assertEquals(SAVE,host.load());
            host.closePet();
            shadowOf(Looper.getMainLooper()).idle();
            service.destroy();
            assertFalse(app.session.ready());
        }
    }

    @Test public void onlyAnActiveFloatingSessionCanReturnAfterProcessLoss() throws Exception {
        CompanionApp app=(CompanionApp)org.robolectric.RuntimeEnvironment.getApplication();
        ShadowSettings.setCanDrawOverlays(true);
        PetSession.Host host=app.session.new Host();
        assertTrue(host.commitHome(SAVE));
        ServiceController<PetOverlayService> cold=Robolectric.buildService(PetOverlayService.class).create();
        assertEquals(android.app.Service.START_NOT_STICKY,cold.get().onStartCommand(null,0,1));
        cold.destroy();
        try(ActivityController<MainActivity> c=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity a=c.get();
            a.requestFloating();
            Intent intent=shadowOf(a).getNextStartedService();
            ServiceController<PetOverlayService> first=Robolectric.buildService(PetOverlayService.class,intent).create();
            assertEquals(android.app.Service.START_STICKY,first.get().onStartCommand(intent,0,1));
            c.pause().stop();
            first.get().onTaskRemoved(new Intent());
            assertTrue(new JSONObject(host.environment()).getBoolean("floating"));
            first.destroy();
        }
        app.session=new PetSession(app,vault);
        PetSession.Host revived=app.session.new Host();
        assertFalse(app.session.ready());
        ServiceController<PetOverlayService> restart=Robolectric.buildService(PetOverlayService.class).create();
        assertEquals(android.app.Service.START_STICKY,restart.get().onStartCommand(null,0,2));
        assertTrue(app.session.ready());
        assertTrue(new JSONObject(revived.environment()).getBoolean("floating"));
        assertEquals(SAVE,revived.load());
        assertNull(shadowOf(restart.get()).getNextStartedActivity());
        Intent stop=new Intent().setAction("com.qpet.mobile.CLOSE_OVERLAY");
        assertEquals(android.app.Service.START_NOT_STICKY,restart.get().onStartCommand(stop,0,3));
        restart.destroy();
        assertFalse(app.session.ready());
        ServiceController<PetOverlayService> closed=Robolectric.buildService(PetOverlayService.class).create();
        assertEquals(android.app.Service.START_NOT_STICKY,closed.get().onStartCommand(null,0,4));
        closed.destroy();
        assertFalse(app.session.ready());
        assertEquals(SAVE,revived.load());
    }

    @Test public void rendererRecoveryHasABackoffAndDoesNotOpenAnActivity() throws Exception {
        try(ActivityController<MainActivity> c=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity a=c.get();
            WebView original=web(a.findViewById(android.R.id.content));
            PetSession.Host host=(PetSession.Host)shadowOf(original).getJavascriptInterface("QPetHost");
            assertTrue(host.commitHome(SAVE));
            ShadowSettings.setCanDrawOverlays(true);
            a.requestFloating();
            Intent intent=shadowOf(a).getNextStartedService();
            ServiceController<PetOverlayService> service=Robolectric.buildService(PetOverlayService.class,intent)
                    .create().startCommand(0,1);
            c.pause().stop();
            ViewGroup frame=(ViewGroup)original.getParent();
            PetSession session=PetSession.get(a);
            session.rendererGone(original);
            WebView replacement=web(frame);
            assertNotNull(replacement);
            assertNotSame(original,replacement);
            assertEquals(1,frame.getChildCount());
            assertEquals(SAVE,host.load());
            assertTrue(new JSONObject(host.environment()).getBoolean("floating"));
            session.rendererGone(original);
            assertSame(replacement,web(frame));
            session.rendererGone(replacement);
            assertNull(web(frame));
            assertNull(shadowOf(service.get()).getNextStartedActivity());
            assertFalse(session.ready());
            service.destroy();
        }
    }

    @Test public void phoneUsesSameSingleSession() throws Exception { checkTransfer(false); }

    @Test public void missingFramesOfferNativeRecoveryWithoutRevealingThePreviousPage() throws Exception {
        try(ActivityController<MainActivity> c=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity activity=c.get();
            View content=activity.findViewById(android.R.id.content);
            WebView view=web(content);
            PetSession.Host host=(PetSession.Host)shadowOf(view).getJavascriptInterface("QPetHost");
            assertTrue(host.commitHome(SAVE));
            ShadowSettings.setCanDrawOverlays(true);
            activity.requestFloating();
            Intent intent=shadowOf(activity).getNextStartedService();
            ServiceController<PetOverlayService> service=Robolectric.buildService(PetOverlayService.class,intent)
                .create().startCommand(0,1);
            c.pause();
            ViewGroup frame=(ViewGroup)view.getParent();
            PetSession session=PetSession.get(activity);
            long wait=PetSession.FRAME_WAIT_MS;
            assertTrue(wait>=30000);
            session.screenOff(service.get(),true);
            shadowOf(Looper.getMainLooper()).idleFor(java.time.Duration.ofMillis(wait+1000));
            assertEquals(1,frame.getChildCount());
            session.screenOff(service.get(),false);
            shadowOf(Looper.getMainLooper()).idleFor(java.time.Duration.ofMillis(wait-2000));
            assertEquals(1,frame.getChildCount());
            // A size change should not reset the watchdog indefinitely.
            view.layout(0,0,135,165);
            shadowOf(Looper.getMainLooper()).idleFor(java.time.Duration.ofSeconds(3));
            assertEquals(2,frame.getChildCount());
            android.widget.Button home=(android.widget.Button)frame.getChildAt(1);
            assertEquals(activity.getString(R.string.float_retry),home.getText().toString());
            assertNull(shadowOf(service.get()).getNextStartedActivity());
            service.get().syncScreen();
            host.surfaceFrame(2,view.getWidth(),view.getHeight());
            shadowOf(Looper.getMainLooper()).idleFor(java.time.Duration.ofSeconds(2));
            assertTrue(new JSONObject(host.environment()).getBoolean("paused"));
            assertEquals(0f,view.getAlpha(),0f);
            assertFalse(view.isEnabled());
            assertFalse(session.listeningWindow());
            assertTrue(home.performClick());
            assertEquals(MainActivity.class.getName(),shadowOf(service.get()).getNextStartedActivity().getComponent().getClassName());
            c.resume();
            assertSame(view,web(content));
            assertEquals(0,frame.getChildCount());
            // If even the full-size surface cannot render, a native retry
            // must be reachable and the original adoption must survive.
            shadowOf(Looper.getMainLooper()).idleFor(java.time.Duration.ofMillis(wait+1000));
            assertNull(web(content));
            java.util.ArrayList<View> retry=new java.util.ArrayList<>();
            content.findViewsWithText(retry,activity.getString(R.string.retry),View.FIND_VIEWS_WITH_TEXT);
            // The English explanation also ends with “try again”.
            retry.removeIf(v->!(v instanceof android.widget.Button));
            assertEquals(1,retry.size());
            assertTrue(retry.get(0).performClick());
            assertNotSame(view,web(content));
            assertNotNull(web(content));
            assertEquals(SAVE,host.load());
            service.destroy();
        }
    }

    private void checkTransfer(boolean tablet) throws Exception {
        try (ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup()) {
            MainActivity activity = c.get();
            View content = activity.findViewById(android.R.id.content);
            WebView view = web(content);
            PetSession.Host host = (PetSession.Host) shadowOf(view).getJavascriptInterface("QPetHost");
            assertEquals(tablet,new JSONObject(host.environment()).getBoolean("tablet"));
            String version=activity.getPackageManager().getPackageInfo(activity.getPackageName(),0).versionName;
            assertNotNull(version);
            assertFalse(version.isEmpty());
            assertEquals(version,new JSONObject(host.environment()).getString("version"));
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
            assertFalse(PetSession.get(activity).listeningWindow());
            // The Robolectric WebView has no JS compositor. A mere timeout
            // must not make the room or its hidden controls appear in a tab.
            shadowOf(Looper.getMainLooper()).idleFor(java.time.Duration.ofSeconds(3));
            assertEquals(0f,view.getAlpha(),0f);
            assertFalse(view.isEnabled());
            host.surfaceFrame(-1,view.getWidth(),view.getHeight());
            shadowOf(Looper.getMainLooper()).idle();
            assertEquals(0f,view.getAlpha(),0f);
            assertEquals(version,new JSONObject(host.environment()).getString("version"));
            // A visible overlay still belongs to the locked phone. Waking
            // the display before unlocking must not resume surprises.
            android.os.PowerManager power=activity.getSystemService(android.os.PowerManager.class);
            android.app.KeyguardManager guard=activity.getSystemService(android.app.KeyguardManager.class);
            shadowOf(power).setIsInteractive(false);
            service.get().syncScreen();
            assertTrue(new JSONObject(host.environment()).getBoolean("locked"));
            assertFalse(PetSession.get(activity).listeningWindow());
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
            assertFalse(PetSession.get(activity).listeningWindow());
            service.get().notice();
            service.get().undock();
            assertTrue(new JSONObject(host.environment()).isNull("docked"));
            c.resume();
            for(int i=0;i<3;i++){
                assertSame(view,web(content));
                assertFalse(PetSession.get(activity).listeningWindow());
                assertTrue(new JSONObject(host.environment()).getBoolean("keepFloating"));
                assertFalse(new JSONObject(host.environment()).getBoolean("floating"));
                assertEquals(version,new JSONObject(host.environment()).getString("version"));
                c.pause().stop();
                assertTrue(host.environment(),new JSONObject(host.environment()).getBoolean("floating"));
                assertTrue(new JSONObject(host.environment()).getBoolean("large"));
                assertNull(web(content));
                c.restart().start().resume();
            }
            // A stale acknowledgement cannot reveal an old overlay over the
            // current room, even when the dimensions happen to match.
            host.surfaceFrame(2,view.getWidth(),view.getHeight());
            shadowOf(Looper.getMainLooper()).idleFor(java.time.Duration.ofSeconds(2));
            assertEquals(View.VISIBLE,view.getVisibility());
            assertEquals(0f,view.getAlpha(),0f);
            assertSame(view,web(content));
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
