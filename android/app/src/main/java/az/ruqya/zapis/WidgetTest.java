package az.ruqya.zapis;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;

/**
 * Only for the automatic build check. Guarded by the DUMP permission, which ordinary apps cannot hold
 * but the computer running the check (adb) has, so no other app can feed the widget made-up data.
 */
public class WidgetTest extends BroadcastReceiver {
    @Override
    public void onReceive(final Context ctx, final Intent intent) {
        // 17.12 (3): the same widget thread as the real widgets (WidgetBg), so the check draws the way a phone does;
        // «am broadcast» still waits until the broadcast is finished, i.e. until the files below are written
        WidgetBg.run(goAsync(), () -> handle(ctx, intent));
    }

    void handle(Context ctx, Intent intent) {
        String a = intent.getAction();
        if ("az.ruqya.zapis.CLEANUP_TEST".equals(a)) {
            // 08.12 check: a phone as an older version left it (the notification settings with a token, the server
            // address, a «shown» list with a patient's name, a reminder's alarm, the three notification channels and a
            // notice on screen) — then the cleaning the update runs; the result goes into files/cleanup_test.txt
            String out;
            try {
                android.app.NotificationManager nm = (android.app.NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (android.os.Build.VERSION.SDK_INT >= 26) for (String ch : new String[]{"seans", "sakit", "fon"})
                    nm.createNotificationChannel(new android.app.NotificationChannel(ch, ch, android.app.NotificationManager.IMPORTANCE_LOW));
                ctx.getSharedPreferences(Cleanup.PREFS, 0).edit().putString("token", "00000000-0000-4000-8000-000000000000")
                        .putString("url", "https://invalid.example").putString("shown", "[\"nTest Pasiyent\"]").putString("alarms", "[\"r1\"]").commit();
                android.app.AlarmManager am = (android.app.AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
                int fl = android.app.PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= 23 ? android.app.PendingIntent.FLAG_IMMUTABLE : 0);
                Intent x = new Intent().setClassName(ctx, "az.ruqya.zapis.NotifyAlarm").setAction("az.ruqya.zapis.REMIND");
                am.set(android.app.AlarmManager.RTC, System.currentTimeMillis() + 3600000L, android.app.PendingIntent.getBroadcast(ctx, "r1".hashCode(), x, fl));
                ctx.getSharedPreferences(Cleanup.DONE, 0).edit().clear().commit();
                int chBefore = android.os.Build.VERSION.SDK_INT >= 26 ? nm.getNotificationChannels().size() : -1;
                Cleanup.once(ctx);
                int fl2 = android.app.PendingIntent.FLAG_NO_CREATE | (android.os.Build.VERSION.SDK_INT >= 23 ? android.app.PendingIntent.FLAG_IMMUTABLE : 0);
                boolean alarmLeft = android.app.PendingIntent.getBroadcast(ctx, "r1".hashCode(), x, fl2) != null;
                int chAfter = android.os.Build.VERSION.SDK_INT >= 26 ? nm.getNotificationChannels().size() : -1;
                java.util.Map<String, ?> left = ctx.getSharedPreferences(Cleanup.PREFS, 0).getAll();
                boolean done = ctx.getSharedPreferences(Cleanup.DONE, 0).getBoolean("ntf", false);
                out = "channels_before=" + chBefore + " channels_after=" + chAfter + " prefs_left=" + left.size() + " alarm_left=" + alarmLeft + " done=" + done;
            } catch (Throwable t) {
                out = "error " + t;
            }
            try { java.io.PrintWriter pw = new java.io.PrintWriter(new File(ctx.getFilesDir(), "cleanup_test.txt")); pw.println(out); pw.close(); } catch (Exception ignored) { }
            return;
        }
        if ("az.ruqya.zapis.CONTACTS_TEST".equals(a)) {
            // owner 18.11 check: the same import the app runs (permissions granted by adb), result into a file
            String out;
            try {
                String json = new String(android.util.Base64.decode(intent.getStringExtra("b64"), android.util.Base64.DEFAULT), "UTF-8");
                int[] r = Contacts.importAll(ctx, new org.json.JSONArray(json));
                out = "added=" + r[0] + " skipped=" + r[1];
            } catch (Throwable t) {
                out = "error " + t;
            }
            try {
                java.io.PrintWriter pw = new java.io.PrintWriter(new File(ctx.getFilesDir(), "contacts_test.txt"));
                pw.println(out);
                pw.close();
            } catch (Exception ignored) {
            }
            return;
        }
        if (MonthWidget.ACTION_BIND_TEST.equals(a)) {
            String kind = intent.getStringExtra("kind");   // owner 23.11: day / week widgets
            if ("day".equals(kind)) AgendaWidget.bindTest(ctx, DayWidget.class, "day");
            else if ("week".equals(kind)) AgendaWidget.bindTest(ctx, WeekWidget.class, "week");
            else MonthWidget.bindTest(ctx, intent);
            return;
        }
        if (MonthWidget.ACTION_TEST.equals(a)) {
            // Used by the automatic build check: draws the widget with sample data into a picture file.
            try {
                String json = intent.getStringExtra("json");
                String b64 = intent.getStringExtra("b64");
                if (b64 != null) json = new String(android.util.Base64.decode(b64, android.util.Base64.DEFAULT), "UTF-8");
                JSONObject d = json == null ? null : new JSONObject(json);
                // "now": apply the 12-hour rule of the real widget at this moment (B-06 check)
                long now = intent.getLongExtra("now", 0);
                if (now > 0) d = MonthWidget.fresh(d, now);
                // owner 23.11: "kind" = day / week draws the new widgets; "at" = the date taken as today (sample data)
                String kind = intent.getStringExtra("kind");
                int off = intent.getIntExtra("off", 0), w = intent.getIntExtra("w", 360), h = intent.getIntExtra("h", 380);
                float dens = intent.getFloatExtra("density", 3f);
                Bitmap bmp;
                // 17.12 (3): the made-up «today» only for this picture — no real widget draws in between, and it is
                // cleared even when drawing fails (before, a failure left it set for the real widgets)
                synchronized (WidgetBg.LOCK) {
                    AgendaDraw.testToday = intent.getStringExtra("at");
                    try {
                        bmp = "day".equals(kind) ? AgendaDraw.renderDay(d, off, w, h, dens, 2500000L, MonthWidget.dark(ctx, d))
                                : "week".equals(kind) ? AgendaDraw.renderWeek(d, off, w, h, dens, 2500000L, MonthWidget.dark(ctx, d))
                                : MonthWidget.render(ctx, d, off, w, h, dens, 2500000L);
                    } finally {
                        AgendaDraw.testToday = null;
                    }
                }
                File f = new File(ctx.getFilesDir(), "widget_test.png");
                FileOutputStream out = new FileOutputStream(f);
                bmp.compress(Bitmap.CompressFormat.PNG, 100, out);
                out.close();
            } catch (Throwable t) {
                try {
                    java.io.PrintWriter pw = new java.io.PrintWriter(new File(ctx.getFilesDir(), "widget_test.txt"));
                    t.printStackTrace(pw);
                    pw.close();
                } catch (Exception ignored) {
                }
            }
            return;
        }
    }
}
