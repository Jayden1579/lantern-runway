package kr.yeobaek.lanternrunway;

import java.io.*;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.regex.*;
import org.json.*;

final class Release {
  final String version, hash, downloadUrl;
  final long id, size;

  private Release(String v, long i, long s, String h, String url) {
    version = v;
    id = i;
    size = s;
    hash = h;
    downloadUrl = url;
  }

  static int compare(String a, String b) throws IOException {
    if (a == null || b == null
        || !a.matches("[0-9]{1,8}(\\.[0-9]{1,8}){1,3}")
        || !b.matches("[0-9]{1,8}(\\.[0-9]{1,8}){1,3}")) {
      throw new IOException("Invalid version format");
    }
    String[] x = a.split("\\."), y = b.split("\\.");
    for (int i = 0; i < Math.max(x.length, y.length); i++) {
      int c = Integer.compare(
          i < x.length ? Integer.parseInt(x[i]) : 0,
          i < y.length ? Integer.parseInt(y[i]) : 0);
      if (c != 0) return c;
    }
    return 0;
  }

  static Release parse(JSONObject data, String installed) throws Exception {
    if (data.optBoolean("prerelease") || data.optBoolean("draft")) return null;
    String tag = data.getString("tag_name");
    if (!tag.startsWith("v")) throw new IOException("Invalid tag");
    String v = tag.substring(1);
    if (compare(v, installed) <= 0) return null;
    JSONArray assets = data.getJSONArray("assets");
    String expectedName = "LanternRunway-" + v + ".apk";
    for (int i = 0; i < assets.length(); i++) {
      JSONObject asset = assets.getJSONObject(i);
      if (!expectedName.equals(asset.optString("name"))
          || !"uploaded".equals(asset.optString("state"))) {
        continue;
      }
      long size = asset.getLong("size");
      long id = asset.getLong("id");
      String url = asset.optString("browser_download_url", "");
      String digest = asset.optString("digest", "");
      if (digest.isEmpty() || "null".equals(digest)) {
        Matcher m = Pattern.compile("(?im)^SHA-256\\s+([a-f0-9]{64})\\s*$")
            .matcher(data.optString("body", ""));
        if (m.find()) digest = "sha256:" + m.group(1);
      }
      if (size <= 0
          || size > 40L * 1024 * 1024
          || id <= 0
          || !url.startsWith("https://")
          || !digest.matches("sha256:[a-fA-F0-9]{64}")) {
        throw new IOException("Invalid release asset metadata");
      }
      return new Release(v, id, size, digest.substring(7), url);
    }
    throw new IOException("Expected APK asset not found");
  }

  void copyVerified(InputStream in, OutputStream out) throws Exception {
    byte[] buf = new byte[32768];
    long total = 0;
    MessageDigest md = MessageDigest.getInstance("SHA-256");
    for (int count; (count = in.read(buf)) != -1; ) {
      total += count;
      if (total > size) throw new IOException("APK exceeds declared size");
      md.update(buf, 0, count);
      out.write(buf, 0, count);
    }
    StringBuilder hex = new StringBuilder();
    for (byte b : md.digest()) hex.append(String.format(Locale.US, "%02x", b & 255));
    if (total != size || !hash.equalsIgnoreCase(hex.toString())) {
      throw new IOException("APK checksum mismatch");
    }
  }
}
