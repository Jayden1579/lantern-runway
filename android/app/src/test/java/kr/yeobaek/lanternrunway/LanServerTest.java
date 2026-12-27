package kr.yeobaek.lanternrunway;

import static org.junit.Assert.*;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;
import org.junit.Test;

public class LanServerTest {
  @Test
  public void hostsRoomAndSyncsOverHttpPollAndCommit() throws Exception {
    LanServer server = new LanServer(null, null);
    int port = server.start();
    try {
      String initState = "{\"v\":2,\"rev\":0,\"phase\":\"lobby\",\"seats\":{\"cap\":\"host1\",\"cop\":\"\"}}";
      server.createRoom("K7M2", initState, "host1");

      // 1. iPhone client polls initial state
      HttpURLConnection poll = (HttpURLConnection) new URL(
          "http://127.0.0.1:" + port + "/api/poll?room=K7M2&pid=iphone2&since=-1").openConnection();
      assertEquals(200, poll.getResponseCode());
      JSONObject snap = new JSONObject(readAll(poll.getInputStream()));
      assertEquals(0, snap.getInt("rev"));
      assertTrue(snap.getJSONObject("presence").optBoolean("host1"));
      assertTrue(snap.getJSONObject("presence").optBoolean("iphone2"));

      // 2. iPhone client commits rev 0 -> 1
      String nextState = "{\"v\":2,\"rev\":1,\"phase\":\"lobby\",\"seats\":{\"cap\":\"host1\",\"cop\":\"iphone2\"}}";
      JSONObject body = new JSONObject().put("expectedRev", 0).put("state", nextState);
      HttpURLConnection commit = (HttpURLConnection) new URL(
          "http://127.0.0.1:" + port + "/api/commit?room=K7M2&pid=iphone2").openConnection();
      commit.setRequestMethod("POST");
      commit.setDoOutput(true);
      try (OutputStream os = commit.getOutputStream()) {
        os.write(body.toString().getBytes(StandardCharsets.UTF_8));
      }
      assertEquals(200, commit.getResponseCode());
      JSONObject committed = new JSONObject(readAll(commit.getInputStream()));
      assertTrue(committed.getBoolean("ok"));
      assertEquals(1, committed.getInt("rev"));

      // 3. Stale expectedRev=0 is rejected with 409 Conflict
      HttpURLConnection stale = (HttpURLConnection) new URL(
          "http://127.0.0.1:" + port + "/api/commit?room=K7M2&pid=iphone2").openConnection();
      stale.setRequestMethod("POST");
      stale.setDoOutput(true);
      try (OutputStream os = stale.getOutputStream()) {
        os.write(body.toString().getBytes(StandardCharsets.UTF_8));
      }
      assertEquals(409, stale.getResponseCode());
    } finally {
      server.stop();
    }
  }

  @Test
  public void detectsPrivateIpv4Addresses() {
    assertTrue(LanServer.isPrivateIp("192.168.0.15"));
    assertTrue(LanServer.isPrivateIp("10.0.0.2"));
    assertTrue(LanServer.isPrivateIp("172.20.10.1"));
    assertFalse(LanServer.isPrivateIp("8.8.8.8"));
  }

  private static String readAll(InputStream in) throws IOException {
    ByteArrayOutputStream bos = new ByteArrayOutputStream();
    byte[] buf = new byte[4096];
    for (int n; (n = in.read(buf)) != -1; ) bos.write(buf, 0, n);
    return bos.toString(StandardCharsets.UTF_8.name());
  }
}
