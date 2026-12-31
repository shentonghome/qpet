package com.qpet.mobile;

import static org.junit.Assert.*;
import android.app.Notification;
import android.content.Context;
import java.io.*;
import java.net.URL;
import java.nio.file.Files;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.Signature;
import java.security.cert.Certificate;
import java.util.Arrays;
import java.util.Base64;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk={26,35})
public final class UpdateTransferTest {
    private static final String URL="https://github.com/shentonghome/qpet/releases/download/v1.0.0/file";
    private static String digest(byte[] bytes)throws Exception{
        return ReleaseClient.hex(MessageDigest.getInstance("SHA-256").digest(bytes));
    }
    private static class Reply extends HttpsURLConnection {
        final int status;
        final byte[] data;
        final String range;
        Reply(URL url,int status,byte[] data,String range){
            super(url);this.status=status;this.data=data;this.range=range;
        }
        @Override public int getResponseCode(){return status;}
        @Override public long getContentLengthLong(){return data.length;}
        @Override public InputStream getInputStream(){return new ByteArrayInputStream(data);}
        @Override public String getHeaderField(String key){return "Content-Range".equals(key)?range:null;}
        @Override public void disconnect(){}
        @Override public void connect(){}
        @Override public boolean usingProxy(){return false;}
        @Override public String getCipherSuite(){return null;}
        @Override public Certificate[] getLocalCertificates(){return null;}
        @Override public Certificate[] getServerCertificates(){return null;}
    }
    @Test public void restartAfterPauseAndValidateRange() throws Exception {
        Context app=RuntimeEnvironment.getApplication();
        byte[] full=new byte[262144];
        new java.util.Random(82).nextBytes(full);
        String digest=digest(full);
        File partial=new File(app.getNoBackupFilesDir(),"QPet-package.part");
        ReleaseClient job=new ReleaseClient(app,url->new Reply(url,200,full,null));
        IOException error=assertThrows(IOException.class,()->job.transfer(partial,URL,full.length,digest,
                pct->{if(pct>=25)job.stop(false);}));
        assertEquals("PAUSED",job.failed(error));
        assertEquals(65536,partial.length());
        app.getSharedPreferences("release-transfer",Context.MODE_PRIVATE).edit()
            .putString("version","5.5.0").putInt("size",full.length).putString("digest",digest).commit();
        Reply[] received=new Reply[1];
        ReleaseClient recovered=new ReleaseClient(app,url->received[0]=new Reply(url,206,
            Arrays.copyOfRange(full,65536,full.length),"bytes 65536-262143/262144"));
        JSONObject status=recovered.restore();
        assertEquals("paused",status.getString("phase"));
        assertEquals(25,status.getInt("percent"));
        recovered.transfer(partial,URL,full.length,digest,pct->{});
        assertEquals("bytes=65536-",received[0].getRequestProperty("Range"));
        assertArrayEquals(full,Files.readAllBytes(partial.toPath()));
        recovered.discard();
        assertFalse(partial.exists());
        assertNull(recovered.restore());
    }
    @Test public void unsupportedOrWrongRangeRestartsWithoutAppending() throws Exception {
        Context app=RuntimeEnvironment.getApplication();
        byte[] full="123456abcdef".getBytes("UTF-8");
        File target=new File(app.getCacheDir(),"unit.part");
        for(int mode:new int[]{200,206,416}){
            Files.write(target.toPath(),new byte[]{99,21});
            int[] calls={0};
            ReleaseClient job=new ReleaseClient(app,url->new Reply(url,++calls[0]==1?mode:200,full,"bytes 1-11/12"));
            job.transfer(target,URL,full.length,digest(full),p->{});
            assertArrayEquals(full,Files.readAllBytes(target.toPath()));
            assertEquals(mode==200?"NO_RANGE":"CHANGED",job.reason());
            assertEquals(mode==200?1:2,calls[0]);
        }
        assertTrue(target.delete());
        ReleaseClient job=new ReleaseClient(app,url->new Reply(url,200,full,null));
        Exception shortFile=assertThrows(IOException.class,()->job.transfer(target,URL,full.length+1,digest(full),p->{}));
        assertEquals("SHORT",job.failed(shortFile));
        Exception changed=assertThrows(IOException.class,()->job.transfer(target,URL,full.length,digest(new byte[5]),p->{}));
        assertEquals("VERIFY",job.failed(changed));
        assertEquals("SPACE",job.failed(new IOException("ENOSPC")));
        assertEquals("STORAGE",job.failed(new IOException("STORAGE")));
    }
    private static JSONObject listing(String version,byte[] full)throws Exception{
        String apk="QPet-"+version+"-android.apk";
        org.json.JSONArray files=new org.json.JSONArray();
        for(String name:new String[]{apk,"SHA256SUMS.txt","SHA256SUMS.txt.sig"}){
            files.put(new JSONObject().put("name",name).put("size",full.length).put("state","uploaded")
                .put("digest","sha256:"+digest(full))
                .put("browser_download_url",ReleaseClient.REPO+"/releases/download/v"+version+"/"+name));
        }
        return new JSONObject().put("tag_name","v"+version).put("draft",false).put("prerelease",false).put("assets",files);
    }
    @Test public void mirrorHasSeparateSignatureAndRejectsForgedData()throws Exception{
        KeyPairGenerator generator=KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        KeyPair key=generator.generateKeyPair();
        String pem=Base64.getEncoder().encodeToString(key.getPublic().getEncoded());
        byte[] bytes=listing("5.5.0",new byte[37]).toString().getBytes(StandardCharsets.UTF_8);
        Signature signer=Signature.getInstance("SHA256withRSA");
        signer.initSign(key.getPrivate());
        signer.update("QPet mirror for shentonghome/qpet\n".getBytes(StandardCharsets.UTF_8));
        signer.update(bytes);
        byte[] sig=signer.sign();
        JSONObject index=new JSONObject().put("payload",Base64.getEncoder().encodeToString(bytes))
            .put("signature",Base64.getEncoder().encodeToString(sig));
        assertEquals("v5.5.0",ReleaseClient.mirrorIndex(pem,index).getString("tag_name"));
        assertFalse(ReleaseClient.pinned(pem,"5.5.0",bytes,sig));
        bytes[5]^=1;
        index.put("payload",Base64.getEncoder().encodeToString(bytes));
        assertThrows(IOException.class,()->ReleaseClient.mirrorIndex(pem,index));
        assertTrue(ReleaseClient.host(new URL("https://asset.cnb.cool/download")));
        assertFalse(ReleaseClient.host(new URL("http://cnb.cool/")));
        assertFalse(ReleaseClient.host(new URL("https://asset.cnb.cool.attacker.invalid/download")));
    }
    @Test public void mirrorResumesOnlyMatchingVersionLengthAndDigest()throws Exception{
        Context app=RuntimeEnvironment.getApplication();
        byte[] full="123456abcdef".getBytes(StandardCharsets.UTF_8);
        String name="QPet-5.5.0-android.apk";
        JSONObject live=listing("5.5.0",full);
        for(String mode:new String[]{"offline","range","stale","changed","invalid","size","abort"}){
            File target=new File(app.getCacheDir(),"mirror-"+mode);
            Reply[] received=new Reply[1];
            int[] hits={0};
            ReleaseClient job=new ReleaseClient(app,url->{
                if("cnb.cool".equals(url.getHost())){
                    hits[0]++;
                    assertEquals("/HyperTu-Studio/QPet/-/releases/download/v5.5.0/"+name,url.getPath());
                    if("offline".equals(mode)||"abort".equals(mode))return new Reply(url,200,full,null);
                    if("invalid".equals(mode))return new Reply(url,200,new byte[full.length],null);
                    Reply first=new Reply(url,200,Arrays.copyOf(full,6),null){
                        @Override public long getContentLengthLong(){return -1;}
                    };
                    return first;
                }
                assertEquals("github.com",url.getHost());
                if("range".equals(mode))return received[0]=new Reply(url,206,Arrays.copyOfRange(full,6,12),"bytes 6-11/12");
                return received[0]=new Reply(url,200,full,null);
            });
            JSONObject mirror=listing("stale".equals(mode)?"5.4.0":"5.5.0","changed".equals(mode)?new byte[full.length]:full);
            if("size".equals(mode))mirror.getJSONArray("assets").getJSONObject(0).put("size",11);
            assertEquals("5.5.0",job.choose("offline".equals(mode)?null:live,mirror).getString("version"));
            if("abort".equals(mode)){
                IOException cancelled=assertThrows(IOException.class,()->job.receive(target,name,full.length,digest(full),pct->job.stop(false)));
                assertEquals("PAUSED",job.failed(cancelled));assertNull(received[0]);continue;
            }
            job.receive(target,name,full.length,digest(full),pct->{});
            assertArrayEquals(full,Files.readAllBytes(target.toPath()));
            assertEquals(Arrays.asList("changed","stale","size").contains(mode)?0:1,hits[0]);
            if("range".equals(mode))assertEquals("bytes=6-",received[0].getRequestProperty("Range"));
            else if("offline".equals(mode))assertNull(received[0]);
            else assertNull(received[0].getRequestProperty("Range"));
        }
    }
    @Test public void damagedMirrorDeltaWithOfflineBackupRequestsFullFile() throws Exception {
        Context app=RuntimeEnvironment.getApplication();
        byte[] bytes="delta".getBytes(StandardCharsets.UTF_8);
        String filename="QPet-5.5.0-android.apk.from-5.4.0.qpd";
        JSONObject data=listing("5.5.0",bytes);
        data.getJSONArray("assets").put(new JSONObject().put("name",filename).put("size",bytes.length)
            .put("state","uploaded").put("digest","sha256:"+digest(bytes))
            .put("browser_download_url",ReleaseClient.REPO+"/releases/download/v5.5.0/"+filename));
        int[] calls={0,0};
        ReleaseClient job=new ReleaseClient(app,url->{
            if("cnb.cool".equals(url.getHost())){
                calls[0]++;
                return new Reply(url,200,new byte[bytes.length],null);
            }
            calls[1]++;
            throw new IOException("NETWORK");
        });
        job.choose(null,data);
        File target=new File(app.getCacheDir(),"rejected-delta");
        IOException failure=assertThrows(IOException.class,()->job.receive(target,filename,bytes.length,digest(bytes),p->{}));
        assertEquals("VERIFY",job.failed(failure));
        assertArrayEquals(new int[]{1,1},calls);
        assertFalse(target.exists());
    }
    @Test public void deltaBindsSourceAndSignedTarget() throws Exception {
        File dir=RuntimeEnvironment.getApplication().getCacheDir();
        File source=new File(dir,"old.apk"),patch=new File(dir,"test.qpd"),result=new File(dir,"test.apk");
        byte[] base="123456789".getBytes("UTF-8"),target="456XYZ123".getBytes("UTF-8");
        Files.write(source.toPath(),base);
        try(DataOutputStream out=new DataOutputStream(new FileOutputStream(patch))){
            out.writeBytes("QPD1");out.writeInt(target.length);out.writeInt(base.length);
            out.write(MessageDigest.getInstance("SHA-256").digest(base));
            out.write(MessageDigest.getInstance("SHA-256").digest(target));
            out.writeInt(3);out.writeInt(3);out.writeInt(-1);out.writeInt(3);out.writeBytes("XYZ");
            out.writeInt(0);out.writeInt(3);
        }
        UpdateDelta.apply(source,patch,result,target.length,digest(target),()->{});
        assertArrayEquals(target,Files.readAllBytes(result.toPath()));
        assertThrows(IOException.class,()->UpdateDelta.apply(source,patch,result,target.length,digest(base),()->{}));
        byte[] altered=Files.readAllBytes(patch.toPath());
        altered[92]^=1;
        Files.write(patch.toPath(),altered);
        assertThrows(IOException.class,()->UpdateDelta.apply(source,patch,result,target.length,digest(target),()->{}));
        Files.write(source.toPath(),target);
        assertThrows(IOException.class,()->UpdateDelta.apply(source,patch,result,target.length,digest(target),()->{}));
    }
    @Test public void notificationOffersPauseResumeCancelButNeverInstalls() throws Exception {
        Context app=RuntimeEnvironment.getApplication();
        JSONObject status=new JSONObject().put("version","0.15.0").put("percent",42).put("phase","downloading");
        Notification running=UpdateService.notification(app,status,true);
        assertEquals(42,running.extras.getInt(Notification.EXTRA_PROGRESS));
        assertEquals(2,running.actions.length);
        assertEquals(app.getString(R.string.update_pause),running.actions[0].title.toString());
        assertEquals(app.getString(R.string.update_cancel),running.actions[1].title.toString());
        Notification paused=UpdateService.notification(app,status.put("phase","paused"),false);
        assertEquals(app.getString(R.string.update_resume),paused.actions[0].title.toString());
        Notification ready=UpdateService.notification(app,status.put("phase","ready"),false);
        assertTrue(ready.actions==null||ready.actions.length==0);
        assertNotNull(ready.contentIntent);
    }
}
