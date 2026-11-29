package az.ruqya.zapis;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import org.json.JSONObject;

import java.io.IOException;
import java.net.Socket;

/**
 * 28.11 (owner): «уведомления должны приходить даже когда приложение полностью закрыто … сразу … ЭТО ВАЖНО».
 * The app has no Google push, so it keeps one open line to the server itself: a background service (with the small
 * permanent notice Android requires) holds a WebSocket to Supabase Realtime and listens on this device's own channel
 * «ntf:<device token>». The database broadcasts on it the moment a message or a booking is written
 * (sql/2026-11-instant-notify.sql), so the notice shows within a second, with the app closed or the screen off.
 * Each device has its own token, so every phone of the same account gets it. After a break of the line it reconnects
 * (2 s … 60 s) and asks the server once (Notify.poll) what it missed; the 15-minute check stays as a safety net.
 * Started from the page (Notify.config), after a restart of the phone and after an update (NotifyAlarm), and by the
 * 15-minute check if Android stopped it. Stops with the sign-out or when every notice is off.
 */
public class LiveService extends Service {
    static final String CH_FG = "fon";
    static final int FG_ID = 4712;
    static volatile boolean running;

    private volatile boolean stop;
    private volatile Socket sock;
    private Thread loop;
    private PowerManager.WakeLock wl;

    static void start(Context c) {
        if (Notify.prefs(c).getString("token", "").isEmpty()) return;
        Intent i = new Intent(c, LiveService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Exception ignored) {
            // Android 12+ refuses a start from the background; the next app start or restart of the phone starts it
        }
    }

    static void stopIt(Context c) {
        try { c.stopService(new Intent(c, LiveService.class)); } catch (Exception ignored) { }
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            Notification n = fgNotice(this);
            if (Build.VERSION.SDK_INT >= 34) startForeground(FG_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(FG_ID, n);
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (Notify.prefs(this).getString("token", "").isEmpty()) { stopSelf(); return START_NOT_STICKY; }
        if (loop == null || !loop.isAlive()) {
            stop = false;
            try {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null && wl == null) { wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ruqya:live"); wl.setReferenceCounted(false); wl.acquire(); }
            } catch (Exception ignored) { }
            loop = new Thread(new Runnable() { public void run() { runLoop(); } }, "ruqya-live");
            loop.start();
        }
        running = true;
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        stop = true;
        running = false;
        closeSock();
        if (loop != null) loop.interrupt();
        try { if (wl != null && wl.isHeld()) wl.release(); } catch (Exception ignored) { }
        super.onDestroy();
    }

    static Notification fgNotice(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            if (nm != null && nm.getNotificationChannel(CH_FG) == null) {
                NotificationChannel ch = new NotificationChannel(CH_FG, "Bildirişlər aktivdir · Уведомления включены", NotificationManager.IMPORTANCE_MIN);
                ch.setShowBadge(false);
                ch.setSound(null, null);
                ch.enableVibration(false);
                nm.createNotificationChannel(ch);
            }
            b = new Notification.Builder(c, CH_FG);
        } else {
            b = new Notification.Builder(c).setPriority(Notification.PRIORITY_MIN);
        }
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 8, open, Notify.piFlags());
        b.setSmallIcon(R.drawable.ic_stat).setContentTitle("Mərkəz").setContentText("Bildirişlər aktivdir · Уведомления включены")
                .setOngoing(true).setShowWhen(false).setContentIntent(pi);
        if (Build.VERSION.SDK_INT >= 21) b.setCategory(Notification.CATEGORY_SERVICE).setColor(0xFF405577);
        return b.build();
    }

    /** wss://<project>.supabase.co/realtime/v1/websocket?apikey=…&vsn=1.0.0 (a test may set «live_url» instead) */
    static String wsUrl(Context c) {
        String u = Notify.prefs(c).getString("live_url", "");
        if (!u.isEmpty()) return u;
        String url = Notify.prefs(c).getString("url", ""), key = Notify.prefs(c).getString("key", "");
        if (!url.startsWith("https://") || key.isEmpty()) return "";
        return "wss://" + url.substring(8).replaceAll("/+$", "") + "/realtime/v1/websocket?apikey=" + key + "&vsn=1.0.0";
    }

    private void runLoop() {
        long backoff = 2000;
        while (!stop) {
            String tok = Notify.prefs(this).getString("token", "").replaceAll("[^0-9a-fA-F-]", ""), url = wsUrl(this);
            if (tok.isEmpty() || url.isEmpty()) { stopSelf(); return; }
            long t0 = System.currentTimeMillis();
            try {
                session(url, "realtime:ntf:" + tok);
            } catch (Exception ignored) {
            } finally {
                closeSock();
            }
            if (stop) return;
            if (System.currentTimeMillis() - t0 > 60000) backoff = 2000;
            try { Thread.sleep(backoff); } catch (InterruptedException e) { return; }
            backoff = Math.min(backoff * 2, 60000);
        }
    }

    private void closeSock() {
        Socket s = sock;
        sock = null;
        if (s != null) try { s.close(); } catch (Exception ignored) { }
    }

    /** one connection: join the device's channel, a heartbeat every 25 s, show each broadcast */
    private void session(String url, String topic) throws Exception {
        final Ws ws = Ws.open(url);
        sock = ws.sock;
        ws.send("{\"topic\":\"" + topic + "\",\"event\":\"phx_join\",\"payload\":{\"config\":{\"broadcast\":{\"self\":false,\"ack\":false},\"presence\":{\"key\":\"\"},\"private\":false}},\"ref\":\"1\",\"join_ref\":\"1\"}");
        final Thread hb = new Thread(new Runnable() {
            public void run() {
                int ref = 2;
                while (!stop && sock == ws.sock) {
                    try { Thread.sleep(25000); } catch (InterruptedException e) { return; }
                    try { ws.send("{\"topic\":\"phoenix\",\"event\":\"heartbeat\",\"payload\":{},\"ref\":\"" + (ref++) + "\"}"); } catch (Exception e) { closeSock(); return; }
                }
            }
        }, "ruqya-live-hb");
        hb.start();
        boolean joined = false;
        try {
            while (!stop) {
                String m = ws.read();
                JSONObject o;
                try { o = new JSONObject(m); } catch (Exception e) { continue; }
                String ev = o.optString("event");
                if (!joined && "phx_reply".equals(ev) && "1".equals(o.optString("ref"))) {
                    JSONObject p = o.optJSONObject("payload");
                    if (p == null || !"ok".equals(p.optString("status"))) throw new IOException("join refused");
                    joined = true;
                    Notify.prefs(this).edit().putLong("live_ok", System.currentTimeMillis()).apply();
                    final Context ac = getApplicationContext();
                    new Thread(new Runnable() { public void run() { Notify.poll(ac); } }).start();   // what came while the line was down
                } else if ("broadcast".equals(ev)) {
                    JSONObject p = o.optJSONObject("payload");
                    if (p == null) continue;
                    JSONObject q = p.optJSONObject("payload");
                    if (q == null) q = p;
                    String id = q.optString("id", "").replaceAll("[^0-9a-fA-F-]", "");
                    if (!id.isEmpty()) Notify.live(this, id, q.optString("text", ""), q.optBoolean("quiet", false), "m".equals(q.optString("kind", "m")));
                } else if ("phx_error".equals(ev) || "phx_close".equals(ev)) {
                    throw new IOException(ev);
                }
            }
        } finally {
            hb.interrupt();
        }
    }
}
