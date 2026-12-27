package kr.yeobaek.lanternrunway;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.json.JSONObject;

final class GitHubReleases {
  private static final String LATEST_URL =
      "https://api.github.com/repos/Jayden1579/lantern-runway/releases/latest";
  private static final int CONNECT_MS = 12000;
  private static final int READ_MS = 30000;

  static final class Failure extends IOException {
    final int status;
    Failure(int status) {
      super("HTTP " + status);
      this.status = status;
    }
  }

  static boolean allowedHost(String host) {
    if (host == null) return false;
    String h = host.toLowerCase(Locale.US);
    return h.equals("api.github.com")
        || h.equals("github.com")
        || h.endsWith(".githubusercontent.com");
  }

  static Release latest(String installedVersion) throws Exception {
    HttpURLConnection c = open(LATEST_URL, "application/vnd.github+json");
    try {
      int code = c.getResponseCode();
      if (code == 404) return null;
      if (code != 200) throw new Failure(code);
      String body = readText(c.getInputStream());
      return Release.parse(new JSONObject(body), installedVersion);
    } finally {
      c.disconnect();
    }
  }

  static void download(Release release, File outFile) throws Exception {
    String url = release.downloadUrl;
    for (int hops = 0; hops < 5; hops++) {
      HttpURLConnection c = open(url, "application/octet-stream");
      try {
        int code = c.getResponseCode();
        if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
          String loc = c.getHeaderField("Location");
          if (loc == null || !loc.startsWith("https://")) throw new IOException("Bad redirect");
          url = loc;
          continue;
        }
        if (code != 200) throw new Failure(code);
        try (InputStream in = c.getInputStream();
             OutputStream out = new BufferedOutputStream(new FileOutputStream(outFile))) {
          release.copyVerified(in, out);
        }
        return;
      } finally {
        c.disconnect();
      }
    }
    throw new IOException("Too many redirects");
  }

  private static HttpURLConnection open(String rawUrl, String accept) throws IOException {
    URL u = new URL(rawUrl);
    if (!"https".equalsIgnoreCase(u.getProtocol()) || !allowedHost(u.getHost())) {
      throw new IOException("Disallowed host");
    }
    HttpURLConnection c = (HttpURLConnection) u.openConnection();
    c.setInstanceFollowRedirects(false);
    c.setConnectTimeout(CONNECT_MS);
    c.setReadTimeout(READ_MS);
    c.setRequestProperty("Accept", accept);
    c.setRequestProperty("User-Agent", "LanternRunway/" + BuildConfig.VERSION_NAME);
    return c;
  }

  private static String readText(InputStream in) throws IOException {
    ByteArrayOutputStream bos = new ByteArrayOutputStream();
    byte[] buf = new byte[8192];
    int total = 0;
    for (int n; (n = in.read(buf)) != -1; ) {
      total += n;
      if (total > 512 * 1024) throw new IOException("Response too large");
      bos.write(buf, 0, n);
    }
    return bos.toString(StandardCharsets.UTF_8.name());
  }
}
