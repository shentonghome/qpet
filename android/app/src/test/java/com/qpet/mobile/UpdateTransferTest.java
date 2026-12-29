package com.qpet.mobile;

import static org.junit.Assert.*;
import android.app.Notification;
import android.content.Context;
import java.io.*;
import java.net.URL;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.security.cert.Certificate;
import java.util.Arrays;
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
    private static final class Reply extends HttpsURLConnection {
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
