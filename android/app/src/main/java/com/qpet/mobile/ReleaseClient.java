package com.qpet.mobile;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.Locale;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/** Opt-in release checks. The WebView can ask for an operation, never a URL, path or digest. */
final class ReleaseClient {
    static final String REPO="https://github.com/shentonghome/qpet";
    private static final String LATEST="https://api.github.com/repos/shentonghome/qpet/releases/latest";
    private static final String SUMS="SHA256SUMS.txt";
    private static final int MB=1024*1024;
    private final Context app;
    // The settings UI and the updater must agree, including after an overlay handoff.
    final String installedVersion;
    private final File file;
    private volatile boolean cancelled;
    private String version,digest;
    private int size;
    private boolean trusted;
    private JSONObject listing;
    private long until;
    interface Progress { void set(int value); }

    ReleaseClient(Context context) {
        app=context;
        String name;
        try {
            name=app.getPackageManager().getPackageInfo(app.getPackageName(),0).versionName;
        } catch (PackageManager.NameNotFoundException missing) {
            name=null;
        }
        installedVersion=name==null?"":name;
        file=new File(app.getCacheDir(),"QPet-update.apk");
    }
    void cancel(){cancelled=true;}
    boolean canInstall() { return trusted && file.isFile() && file.length()==size; }
    void begin(){cancelled=false;}
    private void check() throws IOException {
        if(cancelled||System.currentTimeMillis()>until)throw new IOException("cancelled");
    }
    static int number(String v) throws IOException {
        if(!v.matches("(0|[1-9][0-9]{0,3})\\.(0|[1-9][0-9]?)\\.(0|[1-9][0-9]?)"))
            throw new IOException("version");
        String[] p=v.split("\\.");
        return Integer.parseInt(p[0])*10000+Integer.parseInt(p[1])*100+Integer.parseInt(p[2]);
    }
    private static void require(boolean ok) throws IOException {
        if(!ok)throw new IOException("verification");
    }
    static boolean host(URL url) {
        return "https".equals(url.getProtocol()) && url.getPort()==-1 && url.getUserInfo()==null &&
            Arrays.asList("api.github.com","github.com","objects.githubusercontent.com",
                "release-assets.githubusercontent.com").contains(url.getHost());
    }
    static String hex(byte[] data) {
        StringBuilder s=new StringBuilder();
        for(byte b:data)s.append(String.format(Locale.ROOT,"%02x",b&255));
        return s.toString();
    }
    private void copy(String address,OutputStream out,int limit,String expected,Progress progress) throws Exception {
        URL url=new URL(address);
        for(int i=0;i<4;i++){
            check();
            require(host(url));
            HttpsURLConnection c=(HttpsURLConnection)url.openConnection();
            try {
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(7300);
                c.setReadTimeout(11800);
                c.setUseCaches(false);
                c.setRequestProperty("User-Agent","QPet/updates");
                c.setRequestProperty("Accept",address.equals(LATEST)?"application/vnd.github+json":"application/octet-stream");
                int status=c.getResponseCode();
                if(status==301||status==302||status==303||status==307||status==308){
                    url=new URL(url,c.getHeaderField("Location"));
                    continue;
                }
                require(status==200 && c.getContentLengthLong()<=limit);
                MessageDigest sha=MessageDigest.getInstance("SHA-256");
                try(InputStream in=c.getInputStream()){
                    byte[] buf=new byte[65536];
                    int total=0,last=-1;
                    for(int n;(n=in.read(buf))!=-1;){
                        check();
                        total+=n;
                        require(total<=limit);
                        sha.update(buf,0,n);
                        out.write(buf,0,n);
                        int percent=(int)(total*100L/limit);
                        if(progress!=null&&last!=percent)progress.set(last=percent);
                    }
                    if(expected!=null)require(total==limit&&expected.equals(hex(sha.digest())));
                    return;
                }
            } finally {c.disconnect();}
        }
        throw new IOException("redirect");
    }
    private String address(String name){
        return REPO+"/releases/download/v"+version+"/"+name;
    }
    private String name(){return "QPet-"+version+"-android.apk";}
    private JSONObject asset(String name,int max) throws Exception {
        JSONArray assets=listing.getJSONArray("assets");
        JSONObject match=null;
        for(int i=0;i<assets.length();i++){
            JSONObject a=assets.getJSONObject(i);
            if(!name.equals(a.getString("name")))continue;
            require(match==null && address(name).equals(a.getString("browser_download_url")) &&
                "uploaded".equals(a.getString("state")) && a.getLong("size")>0 && a.getLong("size")<=max &&
                a.getString("digest").matches("sha256:[a-f0-9]{64}"));
            match=a;
        }
        require(match!=null);
        return match;
    }
    private byte[] get(String name) throws Exception {
        JSONObject a=asset(name,16384);
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        copy(address(name),out,a.getInt("size"),a.getString("digest").substring(7),null);
        return out.toByteArray();
    }
    JSONObject checkRelease() throws Exception {
        until=System.currentTimeMillis()+24000;
        version=null;trusted=false;listing=null;
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        copy(LATEST,out,MB,null,null);
        return parse(new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8)),installedVersion);
    }
    JSONObject parse(JSONObject data,String current) throws Exception {
        String tag=data.getString("tag_name");
        require(!data.getBoolean("draft")&&!data.getBoolean("prerelease")&&tag.startsWith("v"));
        version=tag.substring(1);
        boolean latest=number(version)<=number(current);
        String notes=data.optString("body");
        JSONObject result=new JSONObject().put("version",version).put("latest",latest)
            .put("notes",notes.substring(0,Math.min(3200,notes.length())));
        if(!latest){
            listing=data;
            JSONObject apk=asset(name(),160*MB);
            asset(SUMS,16384);asset(SUMS+".sig",1024);
            digest=apk.getString("digest").substring(7);
            size=apk.getInt("size");
            result.put("file",name()).put("mb",(size+MB-1)/MB);
        }
        return result;
    }
    static boolean pinned(String pem,String version,byte[] lines,byte[] sig) throws Exception {
        byte[] key=Base64.decode(pem.replace("-----BEGIN PUBLIC KEY-----","")
            .replace("-----END PUBLIC KEY-----",""),Base64.DEFAULT);
        Signature verifier=Signature.getInstance("SHA256withRSA");
        verifier.initVerify(KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(key)));
        verifier.update(("QPet update for shentonghome/qpet v"+version+"\n").getBytes(StandardCharsets.UTF_8));
        verifier.update(lines);
        return verifier.verify(sig);
    }
    JSONObject download(Progress progress) throws Exception {
        until=System.currentTimeMillis()+9*60000;
        trusted=false;
        require(listing!=null&&size>0);
        byte[] sums=get(SUMS),sig=get(SUMS+".sig");
        String pem;
        try(InputStream in=app.getAssets().open("assets/release-public.pem")){
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            for(int n;(n=in.read())!=-1;)out.write(n);
            pem=new String(out.toByteArray(),StandardCharsets.US_ASCII);
        }
        require(pinned(pem,version,sums,sig));
        String text=new String(sums,StandardCharsets.UTF_8);
        require(Arrays.asList(text.split("\n")).contains(digest+"  "+name()));
        try(FileOutputStream out=new FileOutputStream(file)){
            copy(address(name()),out,size,digest,progress);
            out.getFD().sync();
        } catch(Exception failure) {
            if (file.exists() && !file.delete()) android.util.Log.w("QPet","Update cache cleanup deferred");
            throw failure;
        }
        check();
        trusted=true;
        return new JSONObject().put("downloaded",true).put("file",name());
    }
    // PackageInstaller performs the final application ID, signer and upgrade
    // checks. The signed bytes are verified again while entering the session.
    void install() throws Exception {
        until=System.currentTimeMillis()+30000;
        require(trusted&&file.isFile()&&file.length()==size);
        PackageManager pm=app.getPackageManager();
        PackageInfo apk=pm.getPackageArchiveInfo(file.getPath(),0);
        require(apk!=null&&app.getPackageName().equals(apk.packageName)&&version.equals(apk.versionName));
        PackageInstaller installer=pm.getPackageInstaller();
        PackageInstaller.SessionParams p=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(app.getPackageName());
        p.setSize(size);
        if(Build.VERSION.SDK_INT>=31)p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
        int id=installer.createSession(p);
        try(PackageInstaller.Session session=installer.openSession(id)){
            MessageDigest sha=MessageDigest.getInstance("SHA-256");
            try(InputStream in=new FileInputStream(file);OutputStream out=session.openWrite("base.apk",0,size)){
                byte[] buf=new byte[65536];
                for(int n;(n=in.read(buf))!=-1;){
                    check();
                    sha.update(buf,0,n);
                    out.write(buf,0,n);
                }
                session.fsync(out);
            }
            require(digest.equals(hex(sha.digest())));
            int flags=PendingIntent.FLAG_UPDATE_CURRENT;
            if(Build.VERSION.SDK_INT>=31)flags|=PendingIntent.FLAG_MUTABLE;
            Intent callback=new Intent(app,UpdateResult.class).setAction(app.getPackageName()+".UPDATE_RESULT");
            PendingIntent response=PendingIntent.getBroadcast(app,id,callback,flags);
            check();
            session.commit(response.getIntentSender());
        }catch(Exception error){
            installer.abandonSession(id);
            throw error;
        }
    }
}
