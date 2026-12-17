package az.ruqya.zapis;

import android.content.BroadcastReceiver;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 17.12 (3): the widgets' pictures are drawn off the main thread, so a slow phone never shows «not responding» and the
 * home screen does not stutter. One background thread does all widget work in turn (month, day, week, the build
 * check, the cleaning), so two pictures are never drawn at once; LOCK also guards the shared colours
 * (MonthWidget.palette) and AgendaDraw.testToday for any caller outside that thread.
 * A broadcast hands over its PendingResult (goAsync) and it is finished when the work is done (Android allows 10 s
 * for a foreground broadcast; one widget picture takes well under a second).
 */
final class WidgetBg {
    static final Object LOCK = new Object();

    private static final ExecutorService EX = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "widget-draw");
        t.setDaemon(true);
        return t;
    });

    private WidgetBg() {
    }

    /**
     * Runs the work on the widget thread and then finishes the broadcast. Without a PendingResult (a direct call,
     * e.g. from the build check's own loops, where goAsync() gives null) the work runs right here, as before.
     */
    static void run(final BroadcastReceiver.PendingResult pr, final Runnable work) {
        if (pr == null) {
            safe(work);
            return;
        }
        try {
            EX.execute(() -> {
                try {
                    safe(work);
                } finally {
                    pr.finish();
                }
            });
        } catch (Throwable t) {
            // the thread could not take it: do it here, the broadcast must still be finished
            try {
                safe(work);
            } finally {
                pr.finish();
            }
        }
    }

    /** Work with no broadcast to finish (the app handing over new data). */
    static void post(final Runnable work) {
        try {
            EX.execute(() -> safe(work));
        } catch (Throwable t) {
            safe(work);
        }
    }

    private static void safe(Runnable work) {
        try {
            work.run();
        } catch (Throwable ignored) {
            // a widget problem must never crash the app or the home screen
        }
    }
}
