package pluh.game;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** One window with the game in it. All files are inside the app, it never asks for the network. */
public class Main extends Activity {
  static final String HOST = "appassets.androidplatform.net";
  static final Map<String, String> TYPES = new HashMap<String, String>();
  static { String[] t = {"html", "text/html", "js", "text/javascript", "css", "text/css", "woff2", "font/woff2", "png", "image/png", "webmanifest", "application/manifest+json", "txt", "text/plain"}; for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]); }
  WebView web;

  static WebResourceResponse none() { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0])); }

  WebResourceResponse file(Uri u) {
    if (!HOST.equals(u.getHost())) return none();
    String p = u.getPath() == null || u.getPath().length() < 2 ? "index.html" : u.getPath().substring(1), type = TYPES.get(p.substring(p.lastIndexOf('.') + 1));
    try { return new WebResourceResponse(type == null ? "application/octet-stream" : type, type != null && (type.startsWith("text") || type.endsWith("json")) ? "utf-8" : null, getAssets().open("web/" + p)); } catch (IOException e) { return none(); }
  }

  void open() {
    web = new WebView(this);
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setSupportZoom(false); s.setTextZoom(100);
    web.setBackgroundColor(Color.rgb(0x1f, 0xa9, 0xcb)); web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setHapticFeedbackEnabled(false); web.setLongClickable(false);
    web.setOnLongClickListener(new View.OnLongClickListener() { @Override public boolean onLongClick(View v) { return true; } });
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return file(r.getUrl()); }
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
    });
    setContentView(web); web.loadUrl("https://" + HOST + "/index.html");
  }

  void full() { getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION); }

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    // the camera hole belongs to the picture too (the field is newer than the library this is built with)
    if (Build.VERSION.SDK_INT >= 28) try { WindowManager.LayoutParams p = getWindow().getAttributes(); p.getClass().getField("layoutInDisplayCutoutMode").setInt(p, 1); getWindow().setAttributes(p); } catch (Exception e) { /* then without it */ }
    open(); full();
  }
  @Override public void onWindowFocusChanged(boolean on) { super.onWindowFocusChanged(on); if (on) full(); }
  @Override protected void onPause() { web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); full(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
  @Override public void onBackPressed() { web.evaluateJavascript("!!(window.pluh && pluh.back())", new ValueCallback<String>() { @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); } }); }
}
