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
import org.json.JSONException;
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
    private final File file,partial,patch,merged;
    private final android.content.SharedPreferences state;
    private volatile String stop;
    private volatile HttpsURLConnection current;
    private String version,digest;
    private int size;
    private volatile boolean trusted;
    private JSONObject listing;
    private long until=Long.MAX_VALUE;
    private String stage="check",reason="";
    private boolean delta;
    interface Progress { void set(int value); }
    interface Opener { HttpsURLConnection open(URL url) throws IOException; }
    private final Opener opener;

    ReleaseClient(Context context) { this(context,url->(HttpsURLConnection)url.openConnection()); }
    ReleaseClient(Context context,Opener opener) {
        app=context;
        this.opener=opener;
        String name;
        try {
            name=app.getPackageManager().getPackageInfo(app.getPackageName(),0).versionName;
        } catch (PackageManager.NameNotFoundException missing) { name=null; }
        installedVersion=name==null?"":name;
        state=app.getSharedPreferences("release-transfer",Context.MODE_PRIVATE);
        File dir=app.getNoBackupFilesDir();
        file=new File(dir,"QPet-update.apk");
        partial=new File(dir,"QPet-package.part");
        patch=new File(dir,"QPet-delta.part");
        merged=new File(dir,"QPet-merge.part");
    }
    private static void remove(File path) {
        if(path.exists()&&!path.delete())android.util.Log.w("QPet","Update cleanup deferred");
    }
    void discard(){
        trusted=false;
        state.edit().clear().apply();
        remove(file);remove(partial);remove(patch);remove(merged);
    }
    void stop(boolean discard){
        stop=discard?"CANCEL":"PAUSED";
        HttpsURLConnection active=current;
        if(active!=null)new Thread(active::disconnect,"QPet stop transfer").start();
    }
    void cancel(){stop(true);}
    boolean canInstall(){return trusted&&file.isFile()&&file.length()==size;}
    boolean samePackage(ReleaseClient release){
        return version!=null&&version.equals(release.version)&&size==release.size&&digest!=null&&digest.equals(release.digest);
    }
    void begin(){stop=null;reason="";delta=false;}
    private void check() throws IOException {
        if(stop!=null)throw new IOException(stop);
        if(System.currentTimeMillis()>until)throw new IOException("NETWORK");
    }
    private void reserve(long bytes) throws IOException {
        if(bytes<=0)return;
        File dir=file.getParentFile();
        if(dir.getUsableSpace()>=bytes)return;
        android.os.storage.StorageManager storage=app.getSystemService(android.os.storage.StorageManager.class);
        try{
            java.util.UUID volume=storage.getUuidForPath(dir);
            if(storage.getAllocatableBytes(volume)>=bytes){storage.allocateBytes(volume,bytes);return;}
        }catch(IOException|RuntimeException unavailable){/* Device could not reserve the required storage. */}
        throw new IOException("SPACE");
    }
    String version(){return version;}
    String stage(){return stage;}
    String reason(){return reason;}
    boolean delta(){return delta;}
    String failed(Exception failure){
        if(stop!=null)return stop;
        String message=String.valueOf(failure.getMessage());
        if(Arrays.asList("NETWORK","SHORT","SPACE","STORAGE","MANIFEST","VERIFY","MISSING","CHANGED","BACKUP","INSTALL","DENIED").contains(message))return message;
        if(message.contains("ENOSPC")||message.contains("No space"))return "SPACE";
        if(failure instanceof SecurityException)return "install".equals(stage)?"DENIED":"STORAGE";
        if("verification".equals(message)||failure instanceof JSONException||
            failure instanceof java.security.GeneralSecurityException||"version".equals(message))
            return "check".equals(stage)||"manifest".equals(stage)?"MANIFEST":"VERIFY";
        if("install".equals(stage))return "INSTALL";
        if(failure instanceof java.io.FileNotFoundException||"storage".equals(stage))return "STORAGE";
        return "NETWORK";
    }
    JSONObject restore(){
        try{
            String saved=state.getString("version","");
            if(saved.isEmpty())return null;
            if(number(saved)<=number(installedVersion)){discard();return null;}
            version=saved;
            size=state.getInt("size",0);
            digest=state.getString("digest","");
            if(size<=0||size>160*MB||!digest.matches("[0-9a-f]{64}")){discard();return null;}
            delta=!state.getString("patch","").isEmpty();
            String phase="paused",code="INTERRUPTED";
            if(file.isFile()&&file.length()==size){
                verifyManifest(Base64.decode(state.getString("sums",""),Base64.DEFAULT),
                    Base64.decode(state.getString("signature",""),Base64.DEFAULT));
                trusted=true;
                phase="ready";code=state.getString("installError","");
            }
            long bytes=delta?patch.length():partial.length();
            int count=delta?state.getInt("patchSize",0):size;
            int percent=trusted?100:(int)Math.min(100,100L*bytes/Math.max(1,count));
            return new JSONObject().put("version",version).put("file",name()).put("percent",percent)
                .put("delta",delta).put("phase",phase).put("code",code);
        }catch(Exception unavailable){discard();return null;}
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
    private HttpsURLConnection connect(String address,int offset) throws Exception {
        URL url=new URL(address);
        for(int i=0;i<4;i++){
            check();
            require(host(url));
            HttpsURLConnection c=opener.open(url);
            current=c;
            boolean keep=false;
            try{
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(15000);
                c.setReadTimeout(45000);
                c.setUseCaches(false);
                c.setRequestProperty("User-Agent","QPet/updates");
                c.setRequestProperty("Accept-Encoding","identity");
                c.setRequestProperty("Accept",address.equals(LATEST)?"application/vnd.github+json":"application/octet-stream");
                if(offset>0)c.setRequestProperty("Range","bytes="+offset+"-");
                int status=c.getResponseCode();
                if(status==301||status==302||status==303||status==307||status==308){
                    url=new URL(url,c.getHeaderField("Location"));
                    continue;
                }
                keep=true;
                return c;
            }finally{if(!keep)c.disconnect();}
        }
        throw new IOException("MANIFEST");
    }
    private void copy(String address,OutputStream out,int limit,String expected) throws Exception {
        HttpsURLConnection c=connect(address,0);
        try{
            if(c.getResponseCode()!=200)throw new IOException("NETWORK");
            require(c.getContentLengthLong()<=limit);
            MessageDigest sha=MessageDigest.getInstance("SHA-256");
            try(InputStream in=c.getInputStream()){
                byte[] buf=new byte[65536];
                int total=0;
                for(int n;(n=in.read(buf))!=-1;){
                    check();
                    total+=n;
                    require(total<=limit);
                    sha.update(buf,0,n);
                    out.write(buf,0,n);
                }
                if(expected!=null){
                    if(total!=limit)throw new IOException("SHORT");
                    require(expected.equals(hex(sha.digest())));
                }
            }
        }finally{current=null;c.disconnect();}
    }
    void transfer(File target,String location,int length,String expected,Progress progress) throws Exception {
        stage="downloading";
        int start=(int)target.length();
        if(start<0||target.length()>length){remove(target);start=0;reason="CHANGED";}
        if(start<length){
            HttpsURLConnection c=connect(location,start);
            try{
                int status=c.getResponseCode();
                if(start>0&&(status==200||status==206||status==416)){
                    String range="bytes "+start+"-"+(length-1)+"/"+length;
                    if(status!=206||!range.equals(c.getHeaderField("Content-Range"))){
                        reason=status==200?"NO_RANGE":"CHANGED";
                        if(status!=200){
                            c.disconnect();
                            c=connect(location,0);
                            status=c.getResponseCode();
                        }
                        start=0;
                    }
                }
                if(status!=(start>0?206:200))throw new IOException(status==404?"MISSING":"NETWORK");
                if(c.getContentLengthLong()>=0&&c.getContentLengthLong()!=length-start)throw new IOException("SHORT");
                reserve(length-target.length());
                try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(target,start>0)){
                    byte[] buf=new byte[65536];
                    int percent=(int)(start*100L/length);
                    progress.set(percent);
                    for(int n;(n=in.read(buf))!=-1;){
                        check();
                        start+=n;
                        if(start>length)throw new IOException("VERIFY");
                        try{out.write(buf,0,n);}catch(IOException write){
                            if(target.getParentFile().getUsableSpace()<Math.max(n,length-target.length()))throw new IOException("SPACE");
                            throw new IOException("STORAGE");
                        }
                        int next=(int)(start*100L/length);
                        if(next!=percent)progress.set(percent=next);
                    }
                    out.getFD().sync();
                }
                if(start!=length)throw new IOException("SHORT");
            }finally{current=null;c.disconnect();}
        }
        check();
        stage="verifying";
        progress.set(100);
        if(!expected.equals(UpdateDelta.hash(target,this::check)))throw new IOException("VERIFY");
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
        copy(address(name),out,a.getInt("size"),a.getString("digest").substring(7));
        return out.toByteArray();
    }
    JSONObject checkRelease() throws Exception {
        stage="check";
        until=System.currentTimeMillis()+60000;
        version=null;trusted=false;listing=null;
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        copy(LATEST,out,MB,null);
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
    private void verifyManifest(byte[] sums,byte[] sig) throws Exception {
        String pem;
        try(InputStream in=app.getAssets().open("assets/release-public.pem")){
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            for(int n;(n=in.read())!=-1;)out.write(n);
            pem=new String(out.toByteArray(),StandardCharsets.US_ASCII);
        }
        require(pinned(pem,version,sums,sig));
        String text=new String(sums,StandardCharsets.UTF_8);
        require(Arrays.asList(text.split("\n")).contains(digest+"  "+name()));
    }
    JSONObject download(Progress progress) throws Exception {
        until=Long.MAX_VALUE;
        stage="manifest";
        require(listing!=null&&size>0);
        byte[] sums=get(SUMS),sig=get(SUMS+".sig");
        verifyManifest(sums,sig);
        check();
        File base=app.getApplicationInfo().sourceDir==null?null:new File(app.getApplicationInfo().sourceDir);
        String patchName=name()+".from-"+installedVersion+".qpd";
        JSONObject diff=null;
        boolean same=version.equals(state.getString("version",""))&&digest.equals(state.getString("digest",""))
            &&size==state.getInt("size",0);
        if(base!=null&&base.isFile()&&(!same||!state.getString("patch","").isEmpty())){
            try{diff=asset(patchName,(int)(size*.8));}catch(Exception optional){/* full package */}
        }
        String id=diff==null?"":diff.getString("digest").substring(7);
        int bytes=diff==null?0:diff.getInt("size");
        if(!same||!id.equals(state.getString("patch",""))||bytes!=state.getInt("patchSize",0)){
            if(state.contains("version"))reason="CHANGED";
            remove(partial);remove(patch);
        }
        remove(file);remove(merged);
        stage="storage";
        if(!state.edit().clear().putString("version",version).putString("digest",digest).putInt("size",size)
            .putString("sums",Base64.encodeToString(sums,Base64.NO_WRAP))
            .putString("signature",Base64.encodeToString(sig,Base64.NO_WRAP))
            .putString("patch",id).putInt("patchSize",bytes).commit())throw new IOException("STORAGE");
        delta=diff!=null;
        if(delta){
            try{
                reserve(size+bytes-patch.length());
                transfer(patch,address(patchName),bytes,id,progress);
                stage="merging";progress.set(100);
                UpdateDelta.apply(base,patch,merged,size,digest,this::check);
                check();
                if(!merged.renameTo(file))throw new IOException("STORAGE");
                remove(patch);
            }catch(Exception failure){
                remove(merged);
                String code=failed(failure);
                if(stop!=null||!"merging".equals(stage)&&("NETWORK".equals(code)||"SHORT".equals(code)))throw failure;
                remove(patch);
                delta=false;reason="FULL";
                state.edit().putString("patch","").putInt("patchSize",0).apply();
            }
        }
        if(!delta){
            if(!reason.isEmpty()){stage="downloading";progress.set(0);}
            try{transfer(partial,address(name()),size,digest,progress);}
            catch(Exception failure){if("VERIFY".equals(failed(failure)))remove(partial);throw failure;}
            check();
            if(!partial.renameTo(file))throw new IOException("STORAGE");
        }
        check();
        trusted=true;
        return new JSONObject().put("downloaded",true).put("file",name());
    }
    // PackageInstaller performs the final application ID, signer and upgrade
    // checks. The signed bytes are verified again while entering the session.
    void install() throws Exception {
        stage="install";
        until=System.currentTimeMillis()+120000;
        state.edit().remove("installError").apply();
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
            try{installer.abandonSession(id);}catch(RuntimeException ignored){}
            throw error;
        }
    }
}
