#!/usr/bin/env python3
"""28.11: a stand-in for Supabase Realtime for the emulator check of LiveService (android/test-widget.sh).
Accepts the app's WebSocket, answers the channel join, answers heartbeats, then (after DELAY s) broadcasts two notices,
one of them twice (shown once) and one quiet; writes what it saw to the log file. Standard library only."""
import base64, hashlib, json, socket, struct, sys, threading, time

PORT, LOG, DELAY = int(sys.argv[1]), sys.argv[2], float(sys.argv[3] if len(sys.argv) > 3 else 8)
log = open(LOG, "a", buffering=1)

def frame(text):
    b = text.encode()
    h = bytes([0x81]) + (bytes([len(b)]) if len(b) < 126 else bytes([126]) + struct.pack(">H", len(b)))
    return h + b

def recv_exact(c, n):
    out = b""
    while len(out) < n:
        k = c.recv(n - len(out))
        if not k: raise EOFError
        out += k
    return out

def read_msg(c):
    b0, b1 = recv_exact(c, 2)
    op, ln, masked = b0 & 15, b1 & 127, b1 & 128
    if ln == 126: ln = struct.unpack(">H", recv_exact(c, 2))[0]
    elif ln == 127: ln = struct.unpack(">Q", recv_exact(c, 8))[0]
    mk = recv_exact(c, 4) if masked else b"\0\0\0\0"
    p = bytes(x ^ mk[i & 3] for i, x in enumerate(recv_exact(c, ln)))
    return op, bool(masked), p

def serve(c):
    req = b""
    while b"\r\n\r\n" not in req: req += c.recv(4096)
    head = req.decode(errors="replace")
    key = [l.split(":", 1)[1].strip() for l in head.split("\r\n") if l.lower().startswith("sec-websocket-key:")][0]
    acc = base64.b64encode(hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()).decode()
    log.write("request " + head.split("\r\n")[0] + "\n")
    c.sendall(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + acc + "\r\n\r\n").encode())
    topic = None
    def later():
        time.sleep(DELAY)
        try:
            for n in [{"id": "e1000000-0000-4000-8000-000000000001", "text": "Agent A: TEST CANLI MESAJ", "quiet": False, "kind": "m"},
                      {"id": "e1000000-0000-4000-8000-000000000001", "text": "Agent A: TEST CANLI MESAJ", "quiet": False, "kind": "m"},
                      {"id": "e1000000-0000-4000-8000-000000000002", "text": "Agent A: TEST SAKIT MESAJ", "quiet": True, "kind": "m"},
                      {"id": "e1000000-0000-4000-8000-000000000003", "text": "Yeni seans: TEST YENI SEANS 16:00", "quiet": False, "kind": "n"}]:
                c.sendall(frame(json.dumps({"topic": topic, "event": "broadcast", "ref": None, "payload": {"type": "broadcast", "event": "n", "payload": n}})))
            log.write("sent\n")
        except Exception as e:
            log.write("send error %s\n" % e)
    while True:
        try: op, masked, p = read_msg(c)
        except Exception: log.write("closed\n"); return
        if op == 8: log.write("close frame\n"); return
        if op != 1: continue
        m = json.loads(p)
        if not masked: log.write("UNMASKED client frame\n")
        if m.get("event") == "phx_join":
            topic = m["topic"]
            log.write("join %s private=%s\n" % (topic, m["payload"]["config"].get("private")))
            c.sendall(frame(json.dumps({"topic": topic, "event": "phx_reply", "ref": m["ref"], "payload": {"status": "ok", "response": {}}})))
            threading.Thread(target=later, daemon=True).start()
        elif m.get("event") == "heartbeat":
            log.write("heartbeat\n")
            c.sendall(frame(json.dumps({"topic": "phoenix", "event": "phx_reply", "ref": m["ref"], "payload": {"status": "ok", "response": {}}})))

s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(("0.0.0.0", PORT)); s.listen(4)
log.write("listening %d\n" % PORT)
while True:
    c, a = s.accept()
    threading.Thread(target=serve, args=(c,), daemon=True).start()
