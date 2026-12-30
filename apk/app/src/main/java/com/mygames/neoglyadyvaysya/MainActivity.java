package com.mygames.neoglyadyvaysya;

import android.app.Activity;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Показывает игру из папки site, вложенной в приложение. Интернет для игры не нужен. */
public class MainActivity extends Activity {
    // Выдуманный адрес: файлы отдаёт само приложение. Менять нельзя, к нему привязан прогресс игрока
    private static final String HOST = "game.local";

    // Кнопка «Назад»: в забеге пауза, в остальных экранах меню, из меню выход
    private static final String BACK =
            "(function(){"
                    + "if(!$('clip').hidden||spinning||rewardDone)return 1;"
                    + "if(scr==='game'){if(game&&game.state==='run'&&!paused)doPause();else toMenu();return 1}"
                    + "if(scr!=='menu'){show('menu');return 1}"
                    + "return 0})()";

    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        // Только на эмуляторе: сборка управляет игрой при проверке
        if ("ranchu".equals(Build.HARDWARE)) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(0xFF070C0E);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(true);
        web.setOnLongClickListener(v -> true);
        web.setHapticFeedbackEnabled(false);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i("Game", m.messageLevel() + " " + m.message() + " " + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return HOST.equals(request.getUrl().getHost()) ? serve(request) : null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOST.equals(request.getUrl().getHost());
            }
        });
        setContentView(web);
        fullscreen();
        web.loadUrl("https://" + HOST + "/play/index.html");
    }

    private WebResourceResponse serve(WebResourceRequest request) {
        Uri url = request.getUrl();
        String path = url.getPath() == null ? "" : url.getPath().substring(1);
        Map<String, String> headers = new HashMap<>();
        byte[] data;
        try (InputStream in = getAssets().open(path)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] part = new byte[65536];
            for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
            data = out.toByteArray();
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
        }
        int from = 0, to = data.length - 1, code = 200;
        String range = null;
        for (Map.Entry<String, String> h : request.getRequestHeaders().entrySet()) {
            if (h.getKey().equalsIgnoreCase("Range")) range = h.getValue();
        }
        // Видео и звук браузер запрашивает по частям
        if (range != null && range.matches("bytes=\\d+-\\d*")) {
            String[] ends = range.substring(6).split("-");
            from = Integer.parseInt(ends[0]);
            if (ends.length > 1) to = Math.min(to, Integer.parseInt(ends[1]));
            if (from > to) {
                headers.put("Content-Range", "bytes */" + data.length);
                return new WebResourceResponse(type(path), null, 416, "Range Not Satisfiable", headers, new ByteArrayInputStream(new byte[0]));
            }
            code = 206;
            headers.put("Content-Range", "bytes " + from + "-" + to + "/" + data.length);
        }
        headers.put("Accept-Ranges", "bytes");
        headers.put("Content-Length", String.valueOf(to - from + 1));
        headers.put("Cache-Control", "no-store");
        String type = type(path);
        return new WebResourceResponse(type, type.startsWith("text") ? "utf-8" : null, code,
                code == 206 ? "Partial Content" : "OK", headers, new ByteArrayInputStream(data, from, to - from + 1));
    }

    private static String type(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "webp": return "image/webp";
            case "wav": return "audio/wav";
            case "mp3": return "audio/mpeg";
            case "mp4": return "video/mp4";
            case "ttf": return "font/ttf";
            case "png": return "image/png";
            case "svg": return "image/svg+xml";
            default: return "application/octet-stream";
        }
    }

    @SuppressWarnings("deprecation")
    private void fullscreen() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) fullscreen();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        web.evaluateJavascript(BACK, answer -> {
            if (!"1".equals(answer)) finish();
        });
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
