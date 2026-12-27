package com.qpet.mobile;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.regex.Pattern;

/** Only packaged assets can see the native bridge, including subframes. */
final class LocalPages extends WebViewClient {
    private static final String HOST = "appassets.androidplatform.net";
    static final String ROOT = "https://" + HOST + "/renderer/";
    private static final Pattern FILE = Pattern.compile(
        "/(renderer|shared|mobile|assets/sounds|assets/music|node_modules/three)/[a-zA-Z0-9_./-]+");
    private final AssetManager assets;
    private final PetSession session;

    LocalPages(AssetManager assets, PetSession session) {
        this.assets = assets;
        this.session = session;
    }

    private static String localPath(Uri url) {
        if (!"https".equals(url.getScheme()) || !HOST.equals(url.getEncodedAuthority())) return null;
        String path = url.getEncodedPath();
        if (path == null || !FILE.matcher(path).matches() || path.contains("..")) return null;
        return path.substring(1);
    }

    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        String file = localPath(request.getUrl());
        if (request.isForMainFrame())
            return !("renderer/index.html".equals(file) || "renderer/welcome.html".equals(file));
        return !"renderer/settings.html".equals(file);
    }

    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        String file = localPath(request.getUrl());
        if (file != null && "GET".equals(request.getMethod())) {
            String mime = mimeType(file);
            if (mime != null) {
                String encoding = mime.startsWith("text/") || file.endsWith(".js") ? "UTF-8" : null;
                try {
                    return new WebResourceResponse(mime, encoding, 200, "OK",
                        Collections.singletonMap("X-Content-Type-Options", "nosniff"), assets.open(file));
                } catch (IOException ignored) { /* Report a local 404, never fall through to the network. */ }
            }
        }
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeType(String file) {
        if (file.endsWith(".js")) return "application/javascript";
        if (file.endsWith(".html")) return "text/html";
        if (file.endsWith(".css")) return "text/css";
        if (file.endsWith(".webp")) return "image/webp";
        if (file.endsWith(".png")) return "image/png";
        if (file.endsWith(".mp3")) return "audio/mpeg";
        if (file.endsWith(".wav")) return "audio/wav";
        return null;
    }

    @Override public void onPageFinished(WebView view, String url) {
        session.pageReady(view);
    }

    @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        session.rendererGone(view);
        return true;
    }
}
