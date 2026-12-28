package com.qpet.mobile;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** A shutter writes one game frame. No broad media-read or camera permission. */
final class PetPhotos {
    static boolean valid(byte[] bytes) {
        int n = bytes.length;
        if (n < 16 || n > 9 * 1024 * 1024 || bytes[0] != -1 || bytes[1] != (byte)0xd8 ||
                bytes[2] != -1 || bytes[n-2] != -1 || bytes[n-1] != (byte)0xd9) return false;
        android.graphics.BitmapFactory.Options info = new android.graphics.BitmapFactory.Options();
        info.inJustDecodeBounds = true;
        android.graphics.BitmapFactory.decodeByteArray(bytes,0,n,info);
        return info.outWidth > 0 && info.outHeight > 0 && info.outWidth <= 4096 && info.outHeight <= 4096
                && "image/jpeg".equals(info.outMimeType);
    }

    static void write(Context app, byte[] bytes) throws IOException {
        if (!valid(bytes)) throw new IOException("Bad frame");
        String name = "QPet-" + System.currentTimeMillis() + ".jpg";
        if (Build.VERSION.SDK_INT < 29) {
            legacy(app, bytes, name);
            return;
        }
        ContentResolver resolver = app.getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Images.Media.DISPLAY_NAME, name);
        values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/QPet");
        values.put(MediaStore.Images.Media.IS_PENDING, 1);
        Uri image = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,values);
        if (image == null) throw new IOException("Cannot create image");
        boolean published = false;
        try {
            try (OutputStream stream = resolver.openOutputStream(image,"w")) {
                if (stream == null) throw new IOException("Cannot open image");
                stream.write(bytes);
            }
            values.clear();
            values.put(MediaStore.Images.Media.IS_PENDING, 0);
            if (resolver.update(image,values,null,null) != 1) throw new IOException("Not published");
            published = true;
        } finally {
            if (!published) resolver.delete(image,null,null);
        }
    }

    @SuppressWarnings("deprecation")
    private static void legacy(Context app, byte[] bytes, String name) throws IOException {
        File folder = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),"QPet");
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("No Pictures folder");
        File image = new File(folder,name);
        if (!image.createNewFile()) throw new IOException("Name taken");
        try (OutputStream out = new FileOutputStream(image)) {
            out.write(bytes);
        } catch (IOException | RuntimeException failed) {
            image.delete();
            throw failed;
        }
        MediaScannerConnection.scanFile(app, new String[]{image.getPath()}, new String[]{"image/jpeg"}, null);
    }
}
