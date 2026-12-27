package kr.yeobaek.lanternrunway;

import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import java.io.*;
import java.util.Arrays;
import java.util.concurrent.*;
import org.json.JSONObject;

/** Air 앱과 동일한 검증 기반 자체 업데이트 엔진 (공개 GitHub Releases 사용). */
final class Updates {
  interface Listener {
    void onUpdateState(String stateJson, boolean justReady);
  }

  private static Updates instance;

  static Updates get(Context c) {
    if (instance == null || instance.app != c.getApplicationContext()) {
      instance = new Updates(c.getApplicationContext());
    }
    return instance;
  }

  private final Context app;
  private final Handler main = new Handler(Looper.getMainLooper());
  private final ExecutorService worker = Executors.newSingleThreadExecutor();
  private final SharedPreferences prefs;
  private final File dir, apk;

  private MainActivity host;
  private Listener listener;
  private boolean busy, waitingPermission;
  private String message = "", ready = "";

  private Updates(Context app) {
    this.app = app;
    prefs = app.getSharedPreferences("lantern_updates", Context.MODE_PRIVATE);
    dir = new File(app.getCacheDir(), "updates");
    apk = new File(dir, "LanternRunway.apk");
  }

  void resume(MainActivity a, Listener l) {
    host = a;
    listener = l;
    if (waitingPermission) {
      waitingPermission = false;
      if (app.getPackageManager().canRequestPackageInstalls()) install();
      else message = "설치 권한을 허용한 뒤 다시 눌러 주세요.";
    }
    emit(false);
    long elapsed = System.currentTimeMillis() - prefs.getLong("checked", 0);
    if (!busy && ready.isEmpty() && (elapsed < 0 || elapsed >= 6 * 3600000L)) {
      check(true);
    }
  }

  void pause(MainActivity a) {
    if (a == host) {
      host = null;
      listener = null;
    }
  }

  String stateJson() {
    if (!ready.isEmpty() && !apk.isFile()) {
      ready = "";
      message = "";
      prefs.edit().remove("checked").apply();
    }
    JSONObject o = new JSONObject();
    try {
      o.put("version", BuildConfig.VERSION_NAME);
      o.put("busy", busy);
      o.put("ready", ready);
      o.put("message", message);
    } catch (Exception ignored) { }
    return o.toString();
  }

  private void emit(boolean justReady) {
    if (listener != null) listener.onUpdateState(stateJson(), justReady);
  }

  void checkManual() {
    if (busy) return;
    check(false);
  }

  private void check(boolean silent) {
    busy = true;
    if (!silent) message = "새 버전 확인 중…";
    emit(false);
    worker.execute(() -> {
      try {
        Release release = GitHubReleases.latest(BuildConfig.VERSION_NAME);
        if (release == null) {
          apk.delete();
          prefs.edit().putLong("checked", System.currentTimeMillis()).apply();
          finish(silent ? "" : "최신 버전입니다.", "", false);
          return;
        }
        main.post(() -> {
          message = "v" + release.version + " 다운로드 중…";
          emit(false);
        });
        dir.mkdirs();
        File temp = new File(dir, "incoming.apk");
        try {
          GitHubReleases.download(release, temp);
          if (!validArchive(temp, release.version) || !temp.renameTo(apk)) {
            throw new IOException("APK verification failed");
          }
        } finally {
          temp.delete();
        }
        finish("새 버전 v" + release.version + " 준비 완료. 설치하면 앱이 다시 시작됩니다.", release.version, true);
      } catch (GitHubReleases.Failure e) {
        if (silent) finish("", "", false);
        else if (e.status == 403) finish("요청이 많아 잠시 후 다시 시도해 주세요.", "", false);
        else finish("업데이트 서버에 연결하지 못했습니다. (HTTP " + e.status + ")", "", false);
      } catch (Exception e) {
        finish(silent ? "" : "업데이트 확인에 실패했습니다. 네트워크를 확인해 주세요.", "", false);
      }
    });
  }

  private void finish(String msg, String version, boolean justReady) {
    main.post(() -> {
      busy = false;
      message = msg;
      ready = version;
      emit(justReady);
    });
  }

  @SuppressWarnings("deprecation")
  private boolean validArchive(File file, String version) throws Exception {
    PackageManager pm = app.getPackageManager();
    PackageInfo installed = pm.getPackageInfo(app.getPackageName(), PackageManager.GET_SIGNATURES);
    PackageInfo next = pm.getPackageArchiveInfo(file.getPath(), PackageManager.GET_SIGNATURES);
    return matches(installed, next, version);
  }

  @SuppressWarnings("deprecation")
  static boolean matches(PackageInfo installed, PackageInfo next, String version) {
    return next != null
        && installed.packageName.equals(next.packageName)
        && version.equals(next.versionName)
        && next.versionCode > installed.versionCode
        && installed.signatures != null
        && installed.signatures.length > 0
        && Arrays.equals(installed.signatures, next.signatures);
  }

  void install() {
    main.post(() -> {
      if (host == null || ready.isEmpty()) return;
      try {
        if (!app.getPackageManager().canRequestPackageInstalls()) {
          waitingPermission = true;
          host.startActivity(new Intent(
              Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
              Uri.parse("package:" + app.getPackageName())));
          return;
        }
        if (!validArchive(apk, ready)) {
          ready = "";
          apk.delete();
          message = "설치 파일을 다시 확인해 주세요.";
          emit(false);
          return;
        }
        Uri uri = FileProvider.getUriForFile(app, app.getPackageName() + ".updates", apk);
        host.startActivity(new Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
      } catch (Exception e) {
        waitingPermission = false;
        message = "설치 화면을 열지 못했습니다. 설치 권한을 확인해 주세요.";
        emit(false);
      }
    });
  }
}
