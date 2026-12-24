package com.qpet.mobile;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Local only. A portable export is protected independently by its owner's password. */
final class RoomVault {
    private static final String NAME = "qpet.room.1";
    private SecretKey key;
    RoomVault(SecretKey supplied) { key = supplied; }

    private synchronized SecretKey key(boolean create) throws Exception {
        if (key != null) return key;
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(NAME)) {
            key=(SecretKey)store.getKey(NAME,null);
        } else if (create) {
            KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
            g.init(new KeyGenParameterSpec.Builder(NAME,KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            key=g.generateKey();
        }
        if(key==null)throw new java.security.KeyStoreException();
        return key;
    }

    String seal(String value) throws Exception {
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE,key(true));
        byte[] data=c.doFinal(value.getBytes(StandardCharsets.UTF_8));
        return "room1."+Base64.encodeToString(c.getIV(),Base64.NO_WRAP)+"."+Base64.encodeToString(data,Base64.NO_WRAP);
    }

    String open(String encoded) throws Exception {
        if (encoded == null || !encoded.startsWith("room1.")) return encoded;
        String[] parts=encoded.split("[.]");
        if (parts.length!=3)throw new java.security.GeneralSecurityException();
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,Base64.decode(parts[1],Base64.NO_WRAP)));
        return new String(c.doFinal(Base64.decode(parts[2],Base64.NO_WRAP)),StandardCharsets.UTF_8);
    }
}
