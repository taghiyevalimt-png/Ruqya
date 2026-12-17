package az.ruqya.zapis;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobScheduler;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;

import java.io.File;

/**
 * 08.12.2026 (owner, queue item 14): notifications are removed from the app. A phone that had them on (the 15-minute
 * check, the open line, the reminders' alarms) is cleaned once, right after the update (MY_PACKAGE_REPLACED) and again
 * at the first opening (in case the update broadcast was missed): the scheduled check is cancelled, the reminders'
 * alarms are cancelled, the notification channels and any notice still on screen are removed, and the saved token,
 * server address and «shown» list (patients' names) are deleted. Nothing of it runs again afterwards.
 */
public class Cleanup extends BroadcastReceiver {
    static final String PREFS = "ruqya.notify";   // the old notification settings file
    static final int OLD_JOB = 4711;               // the old 15-minute check
    static final String DONE = "ruqya.cleanup";

    @Override
    public void onReceive(final Context c, Intent i) {
        // 17.12 (3): the disk work off the main thread (WidgetBg), the broadcast finished afterwards
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) WidgetBg.run(goAsync(), () -> run(c));
    }

    static void once(Context c) {
        if (c.getSharedPreferences(DONE, 0).getBoolean("ntf", false)) return;
        run(c);
    }

    static void run(Context c) {
        try {
            JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (js != null) js.cancel(OLD_JOB);
        } catch (Exception ignored) { }
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            JSONArray a = new JSONArray(c.getSharedPreferences(PREFS, 0).getString("alarms", "[]"));
            int fl = PendingIntent.FLAG_NO_CREATE | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            for (int k = 0; am != null && k < a.length(); k++) {
                String id = a.optString(k);
                // the same intent the old app set (its receiver class no longer exists; the match is by name)
                Intent x = new Intent().setClassName(c, "az.ruqya.zapis.NotifyAlarm").setAction("az.ruqya.zapis.REMIND");
                PendingIntent pi = PendingIntent.getBroadcast(c, id.hashCode(), x, fl);
                if (pi != null) { am.cancel(pi); pi.cancel(); }
            }
        } catch (Exception ignored) { }
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancelAll();
                if (Build.VERSION.SDK_INT >= 26) for (String ch : new String[]{"seans", "sakit", "fon"}) {
                    try { nm.deleteNotificationChannel(ch); } catch (Exception ignored) { }
                }
            }
        } catch (Exception ignored) { }
        try { c.getSharedPreferences(PREFS, 0).edit().clear().commit(); } catch (Exception ignored) { }
        try {
            if (Build.VERSION.SDK_INT >= 24) c.deleteSharedPreferences(PREFS);
            else new File(new File(c.getApplicationInfo().dataDir, "shared_prefs"), PREFS + ".xml").delete();   // Android 5–6
        } catch (Exception ignored) { }
        try { new File(c.getFilesDir(), "notify_test.txt").delete(); } catch (Exception ignored) { }
        c.getSharedPreferences(DONE, 0).edit().putBoolean("ntf", true).apply();
    }
}
