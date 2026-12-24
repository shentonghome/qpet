package com.qpet.mobile;

import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/** One document selected by its owner. Never enumerate storage or hold a URI
 * grant after the transfer. Import is offered only before first adoption. */
final class BackupFiles {
    static final int SAVE = 5101;
    static final int OPEN = 5102;
    private static final int LIMIT = 4 * 1024 * 1024;
    private BackupFiles() {}

    static Intent picker(boolean exporting) {
        Intent i = new Intent(exporting ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(exporting ? "application/json" : "*/*")
                .putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        if (exporting) i.putExtra(Intent.EXTRA_TITLE, "QPet-" + System.currentTimeMillis() + ".json");
        return i;
    }

    static byte[] read(InputStream input) throws IOException {
        if (input == null) throw new IOException();
        try (InputStream in = input; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] bytes = new byte[8192];
            int length;
            while ((length = in.read(bytes)) > 0) {
                if (out.size() + length > LIMIT) throw new IOException();
                out.write(bytes, 0, length);
            }
            if (out.size() == 0) throw new IOException();
            return out.toByteArray();
        }
    }

    static String transfer(ContentResolver resolver, Uri uri, String data) throws IOException {
        if (!ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) throw new IOException();
        if (data == null) return new String(read(resolver.openInputStream(uri)), StandardCharsets.UTF_8);
        byte[] bytes = data.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > LIMIT) throw new IOException();
        try (OutputStream out = resolver.openOutputStream(uri, "wt")) {
            if (out == null) throw new IOException();
            out.write(bytes);
        }
        if (!Arrays.equals(bytes, read(resolver.openInputStream(uri)))) throw new IOException();
        return null;
    }
}
