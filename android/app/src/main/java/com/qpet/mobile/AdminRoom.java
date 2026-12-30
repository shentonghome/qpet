package com.qpet.mobile;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.SystemClock;
import android.util.Base64;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Locale;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import org.json.JSONObject;

/** Owner-only local QA roster. No login bit, password or progress in the player profile. */
final class AdminRoom {
    private final SharedPreferences store;
    private final RoomVault vault;
    private final Context context;
    private boolean open;
    private int failures;
    private long until;
    private String armed;
    private long heldAt;
    private String original;

    AdminRoom(Context app, RoomVault vault) {
        context=app;
        store=app.getSharedPreferences("qa-companions",Context.MODE_PRIVATE);
        this.vault=vault;
    }

    private JSONObject verifier() throws Exception {
        try (BufferedReader file=new BufferedReader(new InputStreamReader(
                context.getAssets().open("assets/admin-verifier.json"),StandardCharsets.UTF_8))) {
            StringBuilder body=new StringBuilder();
            for(String line;(line=file.readLine())!=null;)body.append(line);
            return new JSONObject(body.toString());
        }
    }

    static boolean matches(String password,JSONObject info) throws Exception {
        if(password==null||password.length()>80)return false;
        String normalized=password.replaceAll("[\\s-]","").toUpperCase(Locale.ROOT);
        if(!normalized.matches("[A-HJ-NP-Z2-9]{24}"))return false;
        byte[] salt=Base64.decode(info.getString("salt"),Base64.DEFAULT);
        byte[] digest=Base64.decode(info.getString("digest"),Base64.DEFAULT);
        if(salt.length!=16||digest.length!=32||info.getInt("iterations")!=600000)return false;
        char[] secret=normalized.toCharArray();
        PBEKeySpec spec=new PBEKeySpec(secret,salt,600000,256);
        Arrays.fill(secret,'\0');
        try {
            byte[] result=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            try { return MessageDigest.isEqual(result,digest); }
            finally { Arrays.fill(result,(byte)0); }
        } finally { spec.clearPassword(); }
    }

    // Called off the UI thread. A failure never opens the test data file.
    synchronized String enter(String password) {
        if(open)return "denied";
        if(SystemClock.elapsedRealtime()<until)return "wait";
        try {
            if(!matches(password,verifier())) {
                if(++failures<5)return "password";
                failures=0;
                until=SystemClock.elapsedRealtime()+60000;
                return "wait";
            }
            failures=0;
            open=true;
            return "ok";
        } catch(Exception unavailable) { return "storage"; }
    }

    synchronized String load() {
        if(!open)return "";
        for(String name:new String[]{"session","previous"}) {
            String data=store.getString(name,null);
            if(data==null && name.equals("session"))return "null";
            if(data==null)break;
            try {
                String text=vault.open(data);
                if(!PetSession.valid(text))continue;
                original=data;
                return text;
            } catch(Exception damaged) { /* Try the previous snapshot, preserving the broken file. */ }
        }
        return "";
    }

    synchronized boolean save(String text,boolean commit) {
        if(!open||!PetSession.valid(text))return false;
        try {
            String sealed=vault.seal(text);
            SharedPreferences.Editor edit=store.edit().putString("session",sealed);
            if(original!=null)edit.putString("previous",original);
            if(commit) { if(!edit.commit())return false; } else edit.apply();
            original=sealed;
            return true;
        } catch(Exception unavailable) { return false; }
    }

    synchronized void cancelHold() { armed=null; }

    // A debug flag in a save grants no authority. Only the current
    // in-memory authenticated test profile can arm a single maintenance job.
    synchronized boolean maintain(String op,java.util.function.BooleanSupplier clearApplication) {
        String action=armed;
        armed=null;
        if(!open || original==null || op==null)return false;
        if("cancel".equals(op))return true;
        long now=SystemClock.elapsedRealtime();
        if("arm-clear".equals(op)||"arm-reset".equals(op)) {
            armed=op.substring(4);heldAt=now;
            return true;
        }
        if(!op.equals(action)||now-heldAt<1900||now-heldAt>9000)return false;
        boolean ok="reset".equals(op)?store.edit().clear().commit():
            "clear".equals(op)&&clearApplication.getAsBoolean();
        if(ok)leave();
        return ok;
    }

    synchronized void leave() {
        cancelHold();
        open=false;
        original=null;
    }
}
