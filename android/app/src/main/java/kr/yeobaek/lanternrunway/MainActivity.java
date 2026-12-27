package kr.yeobaek.lanternrunway;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.*;
import androidx.webkit.WebViewAssetLoader;
import org.json.JSONObject;

public class MainActivity extends AppCompatActivity implements Updates.Listener, LanServer.HostListener {
  private static final String BASE_ASSET_URL =
      "https://appassets.androidplatform.net/assets/web/index.html";

  private WebView webView;
  private Updates updates;
  private LanServer lanServer;
  private int topCutoutPx = 0;
  private long lastBackMs = 0;

  @SuppressLint("SetJavaScriptEnabled")
  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

    updates = Updates.get(this);
    lanServer = new LanServer(this, this);

    webView = new WebView(this);
    webView.setBackgroundColor(Color.parseColor("#181d25"));
    webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
    setContentView(webView);

    ViewCompat.setOnApplyWindowInsetsListener(webView, (v, insets) -> {
      Insets cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
      topCutoutPx = cutout.top;
      applyCutoutInset();
      return insets;
    });

    WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
        .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
        .build();

    WebSettings ws = webView.getSettings();
    ws.setJavaScriptEnabled(true);
    ws.setDomStorageEnabled(true);
    ws.setDatabaseEnabled(true);
    ws.setUseWideViewPort(true);
    ws.setLoadWithOverviewMode(true);
    ws.setTextZoom(100);
    ws.setMediaPlaybackRequiresUserGesture(false);
    ws.setSupportZoom(false);
    ws.setBuiltInZoomControls(false);

    webView.addJavascriptInterface(new Bridge(), "LanternApp");
    webView.setWebChromeClient(new WebChromeClient());
    webView.setWebViewClient(new WebViewClient() {
      @Override
      public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
        return assetLoader.shouldInterceptRequest(req.getUrl());
      }

      @Override
      public void onPageFinished(WebView view, String url) {
        applyCutoutInset();
        pushUpdateState(updates.stateJson());
      }
    });

    applyImmersiveFullscreen();
    loadWithIntent(getIntent());
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
    loadWithIntent(intent);
  }

  private void loadWithIntent(Intent intent) {
    String url = BASE_ASSET_URL;
    Uri data = intent != null ? intent.getData() : null;
    if (data != null) {
      String room = data.getQueryParameter("room");
      if (room != null && room.matches("(?i)[A-HJ-NP-Z2-9]{4}")) {
        url = BASE_ASSET_URL + "?room=" + room.toUpperCase();
      }
    }
    webView.loadUrl(url);
  }

  @Override
  protected void onResume() {
    super.onResume();
    applyImmersiveFullscreen();
    updates.resume(this, this);
  }

  @Override
  protected void onPause() {
    updates.pause(this);
    super.onPause();
  }

  @Override
  protected void onDestroy() {
    if (lanServer != null) lanServer.stop();
    super.onDestroy();
  }

  @Override
  public void onRoomChanged(String code, String stateJson, String presenceJson) {
    runOnUiThread(() -> {
      if (webView == null) return;
      String js = "window.__onLanState && window.__onLanState("
          + JSONObject.quote(code) + ","
          + JSONObject.quote(stateJson) + ","
          + JSONObject.quote(presenceJson) + ");";
      webView.evaluateJavascript(js, null);
    });
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) applyImmersiveFullscreen();
  }

  private void applyImmersiveFullscreen() {
    WindowInsetsControllerCompat c =
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
    c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    c.hide(WindowInsetsCompat.Type.systemBars());
    c.setAppearanceLightStatusBars(false);
    c.setAppearanceLightNavigationBars(false);
  }

  private void applyCutoutInset() {
    if (webView == null) return;
    float density = getResources().getDisplayMetrics().density;
    int dp = Math.round(topCutoutPx / Math.max(1f, density));
    String js = "document.documentElement.style.setProperty('--android-top-inset','" + dp + "px');";
    webView.evaluateJavascript(js, null);
  }

  private void pushUpdateState(String stateJson) {
    if (webView == null) return;
    String safe = JSONObject.quote(stateJson);
    webView.evaluateJavascript(
        "window.__onUpdateState && window.__onUpdateState(" + safe + ");", null);
  }

  @Override
  public void onUpdateState(String stateJson, boolean justReady) {
    pushUpdateState(stateJson);
    if (justReady) {
      Toast.makeText(this, "새 업데이트가 준비되었습니다. 설정에서 설치해 주세요.", Toast.LENGTH_LONG).show();
    }
  }

  @SuppressWarnings("deprecation")
  @Override
  public void onBackPressed() {
    webView.evaluateJavascript(
        "(() => { const s = document.getElementById('sheet'); if (s && !s.hidden) { s.hidden = true; s.innerHTML = ''; return 'closed'; } return ''; })()",
        res -> {
          if ("\"closed\"".equals(res)) return;
          long now = System.currentTimeMillis();
          if (now - lastBackMs < 1800) {
            finish();
          } else {
            lastBackMs = now;
            Toast.makeText(this, "한 번 더 누르면 종료합니다", Toast.LENGTH_SHORT).show();
          }
        });
  }

  private final class Bridge {
    @JavascriptInterface
    public String getVersionName() {
      return BuildConfig.VERSION_NAME;
    }

    @JavascriptInterface
    public String getUpdateState() {
      return updates.stateJson();
    }

    @JavascriptInterface
    public void checkUpdate() {
      runOnUiThread(updates::checkManual);
    }

    @JavascriptInterface
    public void installUpdate() {
      updates.install();
    }

    @JavascriptInterface
    public void shareInvite(String title, String text, String url) {
      runOnUiThread(() -> {
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("text/plain");
        send.putExtra(Intent.EXTRA_SUBJECT, title);
        send.putExtra(Intent.EXTRA_TEXT, text + "\n" + url);
        startActivity(Intent.createChooser(send, title));
      });
    }

    @JavascriptInterface
    public String startLanServer() {
      JSONObject res = new JSONObject();
      try {
        String ip = LanServer.findLocalIp();
        if (ip == null) {
          res.put("ok", false);
          res.put("error", "no_wifi");
          return res.toString();
        }
        int p = lanServer.start();
        res.put("ok", true);
        res.put("ip", ip);
        res.put("port", p);
        res.put("url", "http://" + ip + ":" + p);
      } catch (Exception e) {
        try {
          res.put("ok", false);
          res.put("error", "bind_fail");
        } catch (Exception ignored) { }
      }
      return res.toString();
    }

    @JavascriptInterface
    public void stopLanServer() {
      lanServer.stop();
    }

    @JavascriptInterface
    public void lanCreateRoom(String code, String stateJson, String pid) {
      lanServer.createRoom(code, stateJson, pid);
    }

    @JavascriptInterface
    public String lanGetSnapshot(String code, String pid) {
      return lanServer.getRoomSnapshot(code, pid);
    }

    @JavascriptInterface
    public boolean lanCommit(String code, int expectedRev, String nextStateJson, String pid) {
      return lanServer.commitState(code, expectedRev, nextStateJson, pid);
    }
  }
}
