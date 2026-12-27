package kr.yeobaek.lanternrunway;

import static org.junit.Assert.*;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.json.*;
import org.junit.Test;

public class ReleaseTest {
  @Test
  public void comparesNumericVersions() throws Exception {
    assertTrue(Release.compare("1.1", "1.0") > 0);
    assertTrue(Release.compare("1.10", "1.2") > 0);
    assertEquals(0, Release.compare("1.0", "1.0.0"));
    assertTrue(Release.compare("1.0", "1.1") < 0);
  }

  @Test
  public void parsesOfficialReleaseWithBodySha256() throws Exception {
    String hash = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    JSONObject asset = new JSONObject()
        .put("name", "LanternRunway-1.1.apk")
        .put("state", "uploaded")
        .put("size", 1024)
        .put("id", 42)
        .put("browser_download_url", "https://github.com/Jayden1579/lantern-runway/releases/download/v1.1/LanternRunway-1.1.apk");
    JSONObject rel = new JSONObject()
        .put("tag_name", "v1.1")
        .put("draft", false)
        .put("prerelease", false)
        .put("body", "Changelog\nSHA-256 " + hash)
        .put("assets", new JSONArray().put(asset));

    Release parsed = Release.parse(rel, "1.0");
    assertNotNull(parsed);
    assertEquals("1.1", parsed.version);
    assertEquals(hash, parsed.hash);
    assertNull(Release.parse(rel, "1.1"));
  }

  @Test
  public void verifiesDownloadedBytesAgainstSha256() throws Exception {
    byte[] payload = "lantern-runway-apk".getBytes(StandardCharsets.UTF_8);
    MessageDigest md = MessageDigest.getInstance("SHA-256");
    StringBuilder hex = new StringBuilder();
    for (byte b : md.digest(payload)) hex.append(String.format("%02x", b & 255));

    JSONObject asset = new JSONObject()
        .put("name", "LanternRunway-1.2.apk")
        .put("state", "uploaded")
        .put("size", payload.length)
        .put("id", 99)
        .put("digest", "sha256:" + hex)
        .put("browser_download_url", "https://github.com/Jayden1579/lantern-runway/releases/download/v1.2/LanternRunway-1.2.apk");
    JSONObject rel = new JSONObject()
        .put("tag_name", "v1.2")
        .put("assets", new JSONArray().put(asset));

    Release r = Release.parse(rel, "1.0");
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    r.copyVerified(new ByteArrayInputStream(payload), out);
    assertArrayEquals(payload, out.toByteArray());
  }

  @Test
  public void restrictsAllowedHosts() {
    assertTrue(GitHubReleases.allowedHost("api.github.com"));
    assertTrue(GitHubReleases.allowedHost("objects.githubusercontent.com"));
    assertFalse(GitHubReleases.allowedHost("evil.example.com"));
  }
}
