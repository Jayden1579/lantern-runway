package kr.yeobaek.lanternrunway;

import android.content.Context;
import android.content.res.AssetManager;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import org.json.JSONObject;

/**
 * 같은 Wi-Fi 또는 모바일 핫스팟에서 갤럭시 폰 자체가 게임 웹서버 + 실시간 방 동기화 서버 역할을 수행.
 * 아이폰(Safari)은 QR 코드로 http://<폰IP>:<포트>/?net=lan&room=XXXX 에 접속해 GitHub Pages 없이 플레이한다.
 */
final class LanServer {
  interface HostListener {
    void onRoomChanged(String code, String stateJson, String presenceJson);
  }

  private static final int DEFAULT_PORT = 8765;
  private static final long PEER_TTL_MS = 12_000L;
  private static final long LONG_POLL_MS = 20_000L;
  private static final int MAX_BODY_BYTES = 16_384;

  static final class Room {
    String stateJson;
    int rev;
    final Map<String, Long> peers = new HashMap<>();
  }

  private final AssetManager assets;
  private final HostListener listener;
  private final ExecutorService pool = Executors.newCachedThreadPool();
  private final Map<String, Room> rooms = new HashMap<>();
  private final Object lock = new Object();

  private volatile ServerSocket server;
  private volatile boolean running;
  private volatile int port;

  LanServer(Context ctx, HostListener listener) {
    this.assets = ctx != null ? ctx.getAssets() : null;
    this.listener = listener;
  }

  synchronized int start() throws IOException {
    if (running && server != null && !server.isClosed()) return port;
    ServerSocket s = bindPort();
    server = s;
    port = s.getLocalPort();
    running = true;
    pool.execute(() -> acceptLoop(s));
    return port;
  }

  private static ServerSocket bindPort() throws IOException {
    for (int p = DEFAULT_PORT; p < DEFAULT_PORT + 10; p++) {
      try {
        ServerSocket s = new ServerSocket();
        s.setReuseAddress(true);
        s.bind(new InetSocketAddress("0.0.0.0", p));
        return s;
      } catch (IOException ignored) { }
    }
    ServerSocket s = new ServerSocket();
    s.setReuseAddress(true);
    s.bind(new InetSocketAddress("0.0.0.0", 0));
    return s;
  }

  synchronized void stop() {
    running = false;
    ServerSocket s = server;
    server = null;
    if (s != null) {
      try { s.close(); } catch (IOException ignored) { }
    }
    synchronized (lock) {
      rooms.clear();
      lock.notifyAll();
    }
  }

  boolean isRunning() {
    return running && server != null && !server.isClosed();
  }

  int getPort() {
    return port;
  }

  /** Wi-Fi 또는 모바일 핫스팟의 사설 IPv4 주소를 찾는다. */
  static String findLocalIp() {
    String fallback = null;
    try {
      Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
      if (ifaces == null) return null;
      while (ifaces.hasMoreElements()) {
        NetworkInterface ni = ifaces.nextElement();
        if (!ni.isUp() || ni.isLoopback() || ni.isVirtual()) continue;
        String name = ni.getName() != null ? ni.getName().toLowerCase(Locale.US) : "";
        boolean preferred = name.startsWith("wlan") || name.startsWith("swlan")
            || name.startsWith("ap") || name.startsWith("softap");
        Enumeration<InetAddress> addrs = ni.getInetAddresses();
        while (addrs.hasMoreElements()) {
          InetAddress addr = addrs.nextElement();
          if (!(addr instanceof Inet4Address) || addr.isLoopbackAddress() || addr.isLinkLocalAddress()) {
            continue;
          }
          String ip = addr.getHostAddress();
          if (ip == null) continue;
          if (preferred && isPrivateIp(ip)) return ip;
          if (fallback == null && isPrivateIp(ip)) fallback = ip;
        }
      }
    } catch (Exception ignored) { }
    return fallback;
  }

  static boolean isPrivateIp(String ip) {
    return ip.startsWith("192.168.")
        || ip.startsWith("10.")
        || ip.matches("^172\\.(1[6-9]|2[0-9]|3[0-1])\\..*");
  }

  // ── 호스트(갤럭시 앱) 내부 직접 호출 API ───────────────────
  void createRoom(String code, String stateJson, String hostPid) {
    String presence;
    synchronized (lock) {
      Room r = new Room();
      r.stateJson = stateJson;
      r.rev = extractRev(stateJson);
      if (hostPid != null && !hostPid.isEmpty()) r.peers.put(hostPid, System.currentTimeMillis());
      rooms.put(code, r);
      presence = presenceJsonLocked(r);
      lock.notifyAll();
    }
    notifyHost(code, stateJson, presence);
  }

  String getRoomSnapshot(String code, String pid) {
    synchronized (lock) {
      Room r = rooms.get(code);
      if (r == null) return "";
      touchLocked(r, pid);
      return buildPayloadLocked(r);
    }
  }

  boolean commitState(String code, int expectedRev, String nextStateJson, String pid) {
    String committed = null;
    String presence = null;
    synchronized (lock) {
      Room r = rooms.get(code);
      if (r == null) return false;
      touchLocked(r, pid);
      if (r.rev != expectedRev) return false;
      r.stateJson = nextStateJson;
      r.rev = extractRev(nextStateJson);
      committed = r.stateJson;
      presence = presenceJsonLocked(r);
      lock.notifyAll();
    }
    notifyHost(code, committed, presence);
    return true;
  }

  void touchPeer(String code, String pid) {
    String state = null;
    String presence = null;
    boolean changed = false;
    synchronized (lock) {
      Room r = rooms.get(code);
      if (r == null) return;
      changed = touchLocked(r, pid);
      if (changed) {
        state = r.stateJson;
        presence = presenceJsonLocked(r);
        lock.notifyAll();
      }
    }
    if (changed) notifyHost(code, state, presence);
  }

  private boolean touchLocked(Room r, String pid) {
    long now = System.currentTimeMillis();
    boolean changed = false;
    if (pid != null && !pid.isEmpty()) {
      Long prev = r.peers.put(pid, now);
      if (prev == null || now - prev > PEER_TTL_MS) changed = true;
    }
    Iterator<Map.Entry<String, Long>> it = r.peers.entrySet().iterator();
    while (it.hasNext()) {
      if (now - it.next().getValue() > PEER_TTL_MS) {
        it.remove();
        changed = true;
      }
    }
    return changed;
  }

  private String presenceJsonLocked(Room r) {
    long now = System.currentTimeMillis();
    JSONObject o = new JSONObject();
    for (Map.Entry<String, Long> e : r.peers.entrySet()) {
      if (now - e.getValue() <= PEER_TTL_MS) {
        try { o.put(e.getKey(), true); } catch (Exception ignored) { }
      }
    }
    return o.toString();
  }

  private String buildPayloadLocked(Room r) {
    try {
      JSONObject o = new JSONObject();
      o.put("state", r.stateJson);
      o.put("presence", new JSONObject(presenceJsonLocked(r)));
      o.put("rev", r.rev);
      return o.toString();
    } catch (Exception e) {
      return "{}";
    }
  }

  private void notifyHost(String code, String stateJson, String presenceJson) {
    if (listener != null) listener.onRoomChanged(code, stateJson, presenceJson);
  }

  private static int extractRev(String stateJson) {
    try {
      return new JSONObject(stateJson).optInt("rev", 0);
    } catch (Exception e) {
      return 0;
    }
  }

  // ── 경량 HTTP 서버 (아이폰 Safari 클라이언트용) ─────────────
  private void acceptLoop(ServerSocket s) {
    while (running && !s.isClosed()) {
      try {
        Socket client = s.accept();
        pool.execute(() -> handleClient(client));
      } catch (IOException ignored) {
        if (!running) break;
      }
    }
  }

  private void handleClient(Socket sock) {
    try (Socket s = sock) {
      s.setSoTimeout(25_000);
      BufferedInputStream in = new BufferedInputStream(s.getInputStream());
      OutputStream out = new BufferedOutputStream(s.getOutputStream());

      String reqLine = readLine(in);
      if (reqLine == null || reqLine.isEmpty()) return;
      String[] parts = reqLine.split(" ");
      if (parts.length < 2) return;
      String method = parts[0].toUpperCase(Locale.US);
      String rawTarget = parts[1];

      int contentLength = 0;
      for (String h; (h = readLine(in)) != null && !h.isEmpty(); ) {
        int sep = h.indexOf(':');
        if (sep > 0 && "content-length".equalsIgnoreCase(h.substring(0, sep).trim())) {
          try { contentLength = Integer.parseInt(h.substring(sep + 1).trim()); } catch (NumberFormatException ignored) { }
        }
      }
      if (contentLength < 0 || contentLength > MAX_BODY_BYTES) {
        writeJson(out, 413, "{\"error\":\"too_large\"}");
        return;
      }
      byte[] body = new byte[contentLength];
      int read = 0;
      while (read < contentLength) {
        int n = in.read(body, read, contentLength - read);
        if (n < 0) break;
        read += n;
      }

      String path = rawTarget;
      String query = "";
      int q = rawTarget.indexOf('?');
      if (q >= 0) {
        path = rawTarget.substring(0, q);
        query = rawTarget.substring(q + 1);
      }
      Map<String, String> params = parseQuery(query);

      if (path.startsWith("/api/")) {
        handleApi(method, path, params, new String(body, 0, read, StandardCharsets.UTF_8), out);
      } else if ("GET".equals(method) || "HEAD".equals(method)) {
        handleStatic(path, "HEAD".equals(method), out);
      } else {
        writeJson(out, 405, "{\"error\":\"method_not_allowed\"}");
      }
    } catch (Exception ignored) { }
  }

  private void handleApi(String method, String path, Map<String, String> params, String body, OutputStream out)
      throws IOException {
    String code = params.getOrDefault("room", "").toUpperCase(Locale.US);
    String pid = params.getOrDefault("pid", "");
    if (!code.matches("^[A-HJ-NP-Z2-9]{4}$")) {
      writeJson(out, 400, "{\"error\":\"bad_code\"}");
      return;
    }

    if ("GET".equals(method) && "/api/poll".equals(path)) {
      int since = -1;
      try { since = Integer.parseInt(params.getOrDefault("since", "-1")); } catch (NumberFormatException ignored) { }
      int peerCount = -1;
      try { peerCount = Integer.parseInt(params.getOrDefault("peers", "-1")); } catch (NumberFormatException ignored) { }
      String payload;
      String notifyState = null;
      String notifyPresence = null;
      synchronized (lock) {
        Room r = rooms.get(code);
        if (r == null) {
          writeJson(out, 404, "{\"error\":\"no_room\"}");
          return;
        }
        if (touchLocked(r, pid)) {
          notifyState = r.stateJson;
          notifyPresence = presenceJsonLocked(r);
          lock.notifyAll();
        }
        long deadline = System.currentTimeMillis() + LONG_POLL_MS;
        while (running && rooms.get(code) == r && since >= 0 && r.rev == since
            && (peerCount < 0 || r.peers.size() == peerCount)) {
          long rem = deadline - System.currentTimeMillis();
          if (rem <= 0) break;
          try { lock.wait(Math.min(rem, 4000L)); } catch (InterruptedException e) { break; }
          if (touchLocked(r, pid)) {
            notifyState = r.stateJson;
            notifyPresence = presenceJsonLocked(r);
          }
        }
        payload = buildPayloadLocked(r);
      }
      if (notifyState != null) notifyHost(code, notifyState, notifyPresence);
      writeJson(out, 200, payload);
      return;
    }

    if ("POST".equals(method) && "/api/commit".equals(path)) {
      try {
        JSONObject req = new JSONObject(body);
        int expectedRev = req.getInt("expectedRev");
        String nextState = req.getString("state");
        boolean ok = commitState(code, expectedRev, nextState, pid);
        String snapshot = getRoomSnapshot(code, pid);
        if (snapshot.isEmpty()) {
          writeJson(out, 404, "{\"error\":\"no_room\"}");
          return;
        }
        JSONObject resp = new JSONObject(snapshot);
        resp.put("ok", ok);
        writeJson(out, ok ? 200 : 409, resp.toString());
      } catch (Exception e) {
        writeJson(out, 400, "{\"error\":\"bad_json\"}");
      }
      return;
    }

    if ("POST".equals(method) && "/api/ping".equals(path)) {
      touchPeer(code, pid);
      writeJson(out, 200, "{\"ok\":true}");
      return;
    }

    writeJson(out, 404, "{\"error\":\"not_found\"}");
  }

  private void handleStatic(String rawPath, boolean headOnly, OutputStream out) throws IOException {
    if (assets == null) {
      writeText(out, 404, "text/plain; charset=utf-8", "not found", headOnly);
      return;
    }
    String rel = rawPath.equals("/") ? "index.html" : rawPath.replaceFirst("^/+", "");
    if (rel.contains("..") || rel.contains("\\")) {
      writeText(out, 403, "text/plain; charset=utf-8", "forbidden", headOnly);
      return;
    }
    byte[] data;
    try (InputStream is = assets.open("web/" + rel)) {
      ByteArrayOutputStream bos = new ByteArrayOutputStream();
      byte[] buf = new byte[8192];
      for (int n; (n = is.read(buf)) != -1; ) bos.write(buf, 0, n);
      data = bos.toByteArray();
    } catch (IOException e) {
      writeText(out, 404, "text/plain; charset=utf-8", "not found", headOnly);
      return;
    }
    writeBytes(out, 200, contentType(rel), data, headOnly);
  }

  private static String contentType(String path) {
    if (path.endsWith(".html")) return "text/html; charset=utf-8";
    if (path.endsWith(".js") || path.endsWith(".mjs")) return "application/javascript; charset=utf-8";
    if (path.endsWith(".css")) return "text/css; charset=utf-8";
    if (path.endsWith(".png")) return "image/png";
    if (path.endsWith(".svg")) return "image/svg+xml";
    if (path.endsWith(".webmanifest") || path.endsWith(".json")) return "application/json; charset=utf-8";
    return "application/octet-stream";
  }

  private static void writeJson(OutputStream out, int status, String json) throws IOException {
    writeBytes(out, status, "application/json; charset=utf-8", json.getBytes(StandardCharsets.UTF_8), false);
  }

  private static void writeText(OutputStream out, int status, String ct, String text, boolean headOnly)
      throws IOException {
    writeBytes(out, status, ct, text.getBytes(StandardCharsets.UTF_8), headOnly);
  }

  private static void writeBytes(OutputStream out, int status, String ct, byte[] data, boolean headOnly)
      throws IOException {
    String reason = status == 200 ? "OK" : status == 409 ? "Conflict" : status == 404 ? "Not Found" : "Error";
    String headers = "HTTP/1.1 " + status + " " + reason + "\r\n"
        + "Content-Type: " + ct + "\r\n"
        + "Content-Length: " + data.length + "\r\n"
        + "Cache-Control: no-store\r\n"
        + "Connection: close\r\n\r\n";
    out.write(headers.getBytes(StandardCharsets.US_ASCII));
    if (!headOnly) out.write(data);
    out.flush();
  }

  private static String readLine(InputStream in) throws IOException {
    ByteArrayOutputStream bos = new ByteArrayOutputStream();
    int b;
    while ((b = in.read()) != -1) {
      if (b == '\n') break;
      if (b != '\r') bos.write(b);
      if (bos.size() > 4096) throw new IOException("Line too long");
    }
    if (b == -1 && bos.size() == 0) return null;
    return bos.toString(StandardCharsets.US_ASCII.name());
  }

  private static Map<String, String> parseQuery(String q) {
    Map<String, String> m = new HashMap<>();
    if (q == null || q.isEmpty()) return m;
    for (String pair : q.split("&")) {
      int eq = pair.indexOf('=');
      if (eq <= 0) continue;
      try {
        m.put(
            URLDecoder.decode(pair.substring(0, eq), "UTF-8"),
            URLDecoder.decode(pair.substring(eq + 1), "UTF-8"));
      } catch (Exception ignored) { }
    }
    return m;
  }
}
