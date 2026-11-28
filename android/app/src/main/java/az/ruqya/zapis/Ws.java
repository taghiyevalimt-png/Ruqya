package az.ruqya.zapis;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.security.MessageDigest;
import java.security.SecureRandom;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/** 28.11: a small WebSocket client for LiveService (RFC 6455, text frames, client masking, ping/pong), TLS with host name check */
final class Ws {
    final Socket sock;
    private final InputStream in;
    private final OutputStream out;
    private final SecureRandom rnd = new SecureRandom();

    private Ws(Socket s) throws IOException {
        sock = s;
        in = new BufferedInputStream(s.getInputStream());
        out = s.getOutputStream();
    }

    static Ws open(String url) throws Exception {
        URI u = new URI(url);
        boolean tls = "wss".equals(u.getScheme());
        String host = u.getHost();
        int port = u.getPort() > 0 ? u.getPort() : (tls ? 443 : 80);
        Socket s;
        if (tls) {
            Socket plain = new Socket();
            plain.connect(new InetSocketAddress(host, port), 15000);
            SSLSocket ss = (SSLSocket) ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(plain, host, port, true);   // the host name goes along (SNI)
            ss.startHandshake();
            if (!HttpsURLConnection.getDefaultHostnameVerifier().verify(host, ss.getSession())) { ss.close(); throw new IOException("host"); }
            s = ss;
        } else {
            s = new Socket();
            s.connect(new InetSocketAddress(host, port), 15000);
        }
        s.setSoTimeout(75000);   // a heartbeat answer comes every 25 s; silence longer than this = a dead line
        s.setTcpNoDelay(true);
        s.setKeepAlive(true);
        Ws w = new Ws(s);
        byte[] k = new byte[16];
        w.rnd.nextBytes(k);
        String key = b64(k);
        String path = (u.getRawPath() == null || u.getRawPath().isEmpty() ? "/" : u.getRawPath()) + (u.getRawQuery() != null ? "?" + u.getRawQuery() : "");
        String req = "GET " + path + " HTTP/1.1\r\nHost: " + host + (u.getPort() > 0 ? ":" + port : "") + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                + "Sec-WebSocket-Key: " + key + "\r\nSec-WebSocket-Version: 13\r\nUser-Agent: Ruqya-Android\r\n\r\n";
        w.out.write(req.getBytes("UTF-8"));
        w.out.flush();
        String status = w.line();
        if (!status.startsWith("HTTP/1.1 101")) { s.close(); throw new IOException("ws " + status); }
        String accept = null;
        for (String h = w.line(); !h.isEmpty(); h = w.line()) {
            int c = h.indexOf(':');
            if (c > 0 && h.substring(0, c).trim().equalsIgnoreCase("Sec-WebSocket-Accept")) accept = h.substring(c + 1).trim();
        }
        MessageDigest sha = MessageDigest.getInstance("SHA-1");
        String want = b64(sha.digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes("UTF-8")));
        if (!want.equals(accept)) { s.close(); throw new IOException("ws accept"); }
        return w;
    }

    static String b64(byte[] d) {
        String a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        StringBuilder o = new StringBuilder();
        for (int i = 0; i < d.length; i += 3) {
            int n = (d[i] & 0xff) << 16 | (i + 1 < d.length ? (d[i + 1] & 0xff) << 8 : 0) | (i + 2 < d.length ? d[i + 2] & 0xff : 0);
            o.append(a.charAt(n >> 18 & 63)).append(a.charAt(n >> 12 & 63)).append(i + 1 < d.length ? a.charAt(n >> 6 & 63) : '=').append(i + 2 < d.length ? a.charAt(n & 63) : '=');
        }
        return o.toString();
    }

    private String line() throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) != -1) {
            if (c == '\n') break;
            if (c != '\r') b.write(c);
            if (b.size() > 8192) throw new IOException("header");
        }
        if (c == -1 && b.size() == 0) throw new IOException("eof");
        return b.toString("UTF-8");
    }

    synchronized void send(String text) throws IOException { frame(0x1, text.getBytes("UTF-8")); }

    private synchronized void frame(int op, byte[] p) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream(p.length + 14);
        b.write(0x80 | op);
        if (p.length < 126) b.write(0x80 | p.length);
        else if (p.length < 65536) { b.write(0x80 | 126); b.write(p.length >> 8); b.write(p.length & 0xff); }
        else { b.write(0x80 | 127); for (int i = 7; i >= 0; i--) b.write(i > 3 ? 0 : (p.length >> (8 * i)) & 0xff); }
        byte[] m = new byte[4];
        rnd.nextBytes(m);
        b.write(m, 0, 4);
        for (int i = 0; i < p.length; i++) b.write(p[i] ^ m[i & 3]);
        out.write(b.toByteArray());
        out.flush();
    }

    private int rd() throws IOException { int c = in.read(); if (c < 0) throw new IOException("eof"); return c; }

    /** the next text message (answers pings, follows continuations); throws when the line closes */
    String read() throws IOException {
        ByteArrayOutputStream msg = new ByteArrayOutputStream();
        while (true) {
            int b0 = rd(), b1 = rd(), op = b0 & 0x0f;
            boolean fin = (b0 & 0x80) != 0, masked = (b1 & 0x80) != 0;
            long len = b1 & 0x7f;
            if (len == 126) len = (rd() << 8) | rd();
            else if (len == 127) { len = 0; for (int i = 0; i < 8; i++) len = (len << 8) | rd(); }
            if (len > 4 * 1024 * 1024) throw new IOException("too big");
            byte[] mk = new byte[4];
            if (masked) for (int i = 0; i < 4; i++) mk[i] = (byte) rd();
            byte[] p = new byte[(int) len];
            int got = 0;
            while (got < len) { int n = in.read(p, got, (int) len - got); if (n < 0) throw new IOException("eof"); got += n; }
            if (masked) for (int i = 0; i < p.length; i++) p[i] ^= mk[i & 3];
            if (op == 0x8) throw new IOException("closed");
            if (op == 0x9) { frame(0xA, p); continue; }
            if (op == 0xA) continue;
            msg.write(p, 0, p.length);
            if (fin) return msg.toString("UTF-8");
        }
    }
}
