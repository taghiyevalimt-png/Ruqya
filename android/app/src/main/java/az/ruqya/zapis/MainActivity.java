package az.ruqya.zapis;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

/**
 * Thin shell: shows the hosted web app full screen and hands every other link
 * (WhatsApp, phone calls, other sites) to the phone. Written to work from Android 5.
 */
public class MainActivity extends Activity {

    private static final String HOST = "taghiyevalimt-png.github.io";
    private static final String HOME = "https://" + HOST + "/Ruqya/";
    // 24.11 (evening): two looks — night (#303147, the default) and sand (#CEBBA0); the page tells which via setLook
    static final String LOOK_PREFS = "ruqya.look";
    static boolean sand(android.content.Context c) {
        return "sand".equals(c.getSharedPreferences(LOOK_PREFS, 0).getString("look", "night"));
    }
    private void applyLook() {
        boolean sand = sand(this);
        int bg = Color.parseColor(sand ? "#CEBBA0" : "#303147"), bar = Color.parseColor(sand ? "#9A765E" : "#303147");
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(bg));
        if (Build.VERSION.SDK_INT >= 21) {
            getWindow().setStatusBarColor(bar);
            getWindow().setNavigationBarColor(bar);
        }
        if (web != null) web.setBackgroundColor(bg);
        if (box != null) box.setBackgroundColor(bar);   // seen only as the bars' strips on Android 15+ (see edgeToEdge)
    }

    /**
     * 17.12 (3), F-02: with targetSdk 35 or newer, Android 15+ draws the window under the status bar, the navigation
     * bar and the keyboard, and ignores the bar colours. Then the page is kept inside: the bars' (and a cut-out's or
     * the keyboard's) sizes become the padding of the WebView's box, whose colour is the bar colour, and the bar
     * icons stay light (both looks have dark bars). On older phones, or while targetSdk is below 35, the system
     * already keeps the page out of the bars — nothing is changed there (no double gap).
     */
    private void edgeToEdge() {
        if (Build.VERSION.SDK_INT < 35 || getApplicationInfo().targetSdkVersion < 35 || box == null) return;
        getWindow().setNavigationBarContrastEnforced(false);   // no grey veil over the 3-button bar: the bar colour, as now
        android.view.WindowInsetsController c = getWindow().getInsetsController();
        if (c != null) c.setSystemBarsAppearance(0, android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
        box.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                android.graphics.Insets b = in.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return WindowInsets.CONSUMED;   // the page gets no second gap (safe-area insets 0 inside)
            }
        });
        box.requestApplyInsets();
    }
    private String offline() {
        boolean sand = sand(this);
        return OFFLINE.replace("#CEBBA0", sand ? "#CEBBA0" : "#303147").replace("#3A2C22", sand ? "#3A2C22" : "#EFEBF3").replace("#9A765E", sand ? "#9A765E" : "#AEB3D8");
    }
    private static final String OFFLINE =
            "<html><head><meta name='viewport' content='width=device-width, initial-scale=1'></head>"
                    + "<body style='font-family:sans-serif;padding:48px 24px;text-align:center;background:#CEBBA0;color:#3A2C22'>"
                    + "<h3>İnternet yoxdur</h3><p>Bağlantını yoxlayın və yenidən cəhd edin.</p>"
                    + "<h3>Нет интернета</h3><p>Проверьте подключение и попробуйте снова.</p>"
                    + "<p><a style='color:#9A765E' href='" + HOME + "'>Yenilə · Обновить</a></p></body></html>";

    private WebView web;
    private FrameLayout box;   // 17.12 (3), F-02: holds the WebView; its padding keeps the page out of the bars

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // 18.12 (4): the «save as» screen of Android 5–9 was open when the phone closed the app (1–2 GB phones)
        if (state != null) pendingName = state.getString(SAVE_NAME);
        Cleanup.once(this);   // 08.12: notifications removed — clean what an earlier version set up (once)
        web = new WebView(this);
        box = new FrameLayout(this);
        box.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        applyLook();   // no flash before the page paints: the colour of the chosen look
        setContentView(box);
        edgeToEdge();

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setTextZoom(100);
        settings.setUserAgentString(settings.getUserAgentString() + " RuqyaApp");
        pickCacheMode();   // 17.12 (3): no network at the start — the saved copy of the app, not the offline page

        web.addJavascriptInterface(new Bridge(), "RuqyaApp");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            // Android 7 and newer.
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handle(request.getUrl());
            }

            // Android 5 and 6 only call this older version.
            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handle(Uri.parse(url));
            }

            // 17.12 (3): which load is the offline page, and whether the real page failed — see onPageFinished
            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                onOfflinePage = offlinePending;
                offlinePending = false;
                mainFailed = false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                // The app's page is on screen: from now on the ordinary cache rules (fresh data, updates).
                view.getSettings().setCacheMode(WebSettings.LOAD_DEFAULT);
                // 17.12 (3): the real page came after the offline page — Back must not lead to the offline page again.
                if (offlineShown && !onOfflinePage && !mainFailed && url != null && url.startsWith(HOME)) {
                    offlineShown = false;
                    view.clearHistory();
                }
            }

            // Android 6 and newer.
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    mainFailed = true;
                    showOffline(view);
                }
            }

            // Android 5.
            @Override
            @SuppressWarnings("deprecation")
            public void onReceivedError(WebView view, int code, String description, String failingUrl) {
                if (Build.VERSION.SDK_INT < 23) {
                    mainFailed = true;
                    showOffline(view);
                }
            }

            // Android 6 and newer: the site itself answered with a server error.
            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 500) {
                    mainFailed = true;
                    showOffline(view);
                }
            }

            // Android 8 and newer: the phone ran out of memory and stopped the page.
            // Start the screen again instead of letting the whole app close.
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (web != null) {
                    ViewGroup parent = (ViewGroup) web.getParent();
                    if (parent != null) {
                        parent.removeView(web);
                    }
                    web.destroy();
                    web = null;
                }
                recreate();
                return true;
            }
        });

        // 17.12: a widget tap is used once — not again when the screen is rebuilt (renderer gone, process restored,
        // reopened from Recents), which opened an old day or a fresh new-booking form again
        String jump = state == null ? jump(getIntent()) : null;
        setIntent(new Intent(Intent.ACTION_MAIN));
        if (jump != null) {
            web.loadUrl(HOME + "#" + jump);
        } else if (state == null || web.restoreState(state) == null) {
            web.loadUrl(HOME);
        }
    }

    /** From a widget tap: "d=2026-11-14" to open a day, "new=..." to start a booking, or null. */
    private static String jump(Intent i) {
        if (i == null || !"az.ruqya.zapis.OPEN".equals(i.getAction())) return null;
        if ((i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null;
        String what, date;
        try {
            what = i.getStringExtra("what");
            date = i.getStringExtra("date");
        } catch (RuntimeException badExtras) {
            return null;   // 18.12 (4): the activity is exported — extras another app made unreadable must not close the app
        }
        if (date != null && !date.matches("\\d{4}-\\d{2}-\\d{2}")) date = null;
        if ("new".equals(what)) return "new=" + (date == null ? "" : date);
        if ("day".equals(what) && date != null) return "d=" + date;
        return null;
    }

    @Override
    protected void onResume() {
        super.onResume();
        // 17.12 (3): the saved copy is only for a start without network — never left on while the network is there
        if (web != null && online()) web.getSettings().setCacheMode(WebSettings.LOAD_DEFAULT);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String j = jump(intent);
        setIntent(new Intent(Intent.ACTION_MAIN));
        if (j == null || web == null) return;
        String[] kv = j.split("=", 2);
        String js = "window.ruqyaOpen&&window.ruqyaOpen('" + (kv.length > 1 ? kv[1] : "") + "'," + ("new".equals(kv[0]) ? "true" : "false") + ")";
        final String url = HOME + "#" + j;
        // If the page is not ready to take the jump (still loading, or the offline page), load it with the jump.
        web.evaluateJavascript("(function(){if(window.ruqyaOpen){" + js + ";return 'ok'}return 'no'})()", v -> {
            if (v == null || !v.contains("ok")) {
                pickCacheMode();
                if (web != null) web.loadUrl(url);
            }
        });
    }

    /** Owner 18.11: patients into the phone's contacts. The list waits here while the phone asks for permission. */
    private static final int CONTACTS_REQ = 77;
    private String pendingContacts;

    private void contactsDone(final int added, final int skipped, final String err) {
        runOnUiThread(() -> {
            if (web != null) web.evaluateJavascript("window.ruqyaContactsDone&&window.ruqyaContactsDone(" + added + "," + skipped + ",'" + err + "')", null);
        });
    }

    private void runContactsImport() {
        final String json = pendingContacts;
        pendingContacts = null;
        if (json == null) return;
        new Thread(() -> {
            try {
                int[] r = Contacts.importAll(MainActivity.this, new org.json.JSONArray(json));
                contactsDone(r[0], r[1], "");
            } catch (Throwable e) {   // 18.12 (4): also out of memory (a huge list on a 1 GB phone) — no app crash
                contactsDone(0, 0, "error");
            }
        }).start();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code != CONTACTS_REQ) return;
        boolean ok = res.length > 0;
        for (int r : res) ok = ok && r == android.content.pm.PackageManager.PERMISSION_GRANTED;
        if (ok) runContactsImport();
        else {
            pendingContacts = null;
            contactsDone(0, 0, "denied");
        }
    }

    /** What the web page may ask of the phone: the widget, saving the Excel file and adding contacts. */
    public class Bridge {
        @JavascriptInterface
        public int version() {
            // 6 (03.12.2026): the first version signed with the fixed release key; the page asks older ones to update
            return 6;
        }

        /** [[name, phone], …] from the patients' list: added straight into the phone's contacts (after permission). */
        @JavascriptInterface
        public boolean importContacts(final String json) {
            if (json == null || json.length() > 5000000) return false;
            runOnUiThread(() -> {
                pendingContacts = json;
                if (Build.VERSION.SDK_INT >= 23 && (checkSelfPermission(android.Manifest.permission.WRITE_CONTACTS) != android.content.pm.PackageManager.PERMISSION_GRANTED
                        || checkSelfPermission(android.Manifest.permission.READ_CONTACTS) != android.content.pm.PackageManager.PERMISSION_GRANTED)) {
                    requestPermissions(new String[]{android.Manifest.permission.READ_CONTACTS, android.Manifest.permission.WRITE_CONTACTS}, CONTACTS_REQ);
                } else {
                    runContactsImport();
                }
            });
            return true;
        }

        /** 17.12 (3): true when saveFile first asks where to save (Android 5–9); the result comes in window.ruqyaSaved. */
        @JavascriptInterface
        public boolean saveAsks() {
            return Build.VERSION.SDK_INT < 29;
        }

        /** The admin's Excel file or PDF report: written to Downloads (Android 10 and newer), then opened.
         *  Android 5–9 have no MediaStore Downloads: the phone's «save as» screen asks where (no permission needed). */
        @JavascriptInterface
        @android.annotation.SuppressLint("NewApi")
        public boolean saveFile(String name, String b64) {
            if (name == null || b64 == null || b64.length() > 40000000) return false;
            final String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
            final boolean pdf = safe.endsWith(".pdf");   // 24.11: the period's PDF report too
            if (!(safe.endsWith(".xlsx") || pdf)) return false;
            final String mime = pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            try {
                byte[] data = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
                if (Build.VERSION.SDK_INT < 29) return askWhere(safe, mime, data);
                android.content.ContentValues v = new android.content.ContentValues();
                v.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, safe);
                v.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(android.provider.MediaStore.MediaColumns.IS_PENDING, 1);
                final Uri uri = getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return false;
                try {
                    java.io.OutputStream o = getContentResolver().openOutputStream(uri);
                    if (o == null) throw new java.io.IOException("no stream");
                    try {
                        o.write(data);
                    } finally {
                        o.close();
                    }
                    android.content.ContentValues done = new android.content.ContentValues();
                    done.put(android.provider.MediaStore.MediaColumns.IS_PENDING, 0);
                    getContentResolver().update(uri, done, null, null);
                } catch (Exception e) {
                    try { getContentResolver().delete(uri, null, null); } catch (Exception ignored) { }
                    return false;
                }
                runOnUiThread(() -> openSaved(uri, mime, safe));
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void setLook(final String look) {
            String l = "sand".equals(look) ? "sand" : "night";
            getSharedPreferences(LOOK_PREFS, 0).edit().putString("look", l).apply();
            runOnUiThread(new Runnable() { public void run() { applyLook(); } });
        }

        @JavascriptInterface
        public void setWidgetData(String json) {
            if (json == null || json.length() > 400000) return;
            getSharedPreferences(MonthWidget.PREFS, 0).edit().putString("data", json).apply();
            MonthWidget.updateAll(MainActivity.this);
        }

        @JavascriptInterface
        public int widgetCount() {
            AppWidgetManager m = AppWidgetManager.getInstance(MainActivity.this);
            return m.getAppWidgetIds(new ComponentName(MainActivity.this, MonthWidget.class)).length
                    + m.getAppWidgetIds(new ComponentName(MainActivity.this, DayWidget.class)).length
                    + m.getAppWidgetIds(new ComponentName(MainActivity.this, WeekWidget.class)).length;
        }

        /** Owner 23.11: «month», «day» or «week» widget onto the home screen (Android 8 and newer, one confirmation). */
        @JavascriptInterface
        public boolean pinWidgetOf(String kind) {
            if (Build.VERSION.SDK_INT < 26) return false;
            Class<?> c = "day".equals(kind) ? DayWidget.class : "week".equals(kind) ? WeekWidget.class : MonthWidget.class;
            try {
                AppWidgetManager m = getSystemService(AppWidgetManager.class);
                if (m == null || !m.isRequestPinAppWidgetSupported()) return false;
                return m.requestPinAppWidget(new ComponentName(MainActivity.this, c), null, null);
            } catch (Exception e) {
                return false;
            }
        }

        /** Android 8 and newer can place the widget on the home screen after one confirmation. */
        @JavascriptInterface
        public boolean pinWidget() {
            if (Build.VERSION.SDK_INT < 26) return false;
            try {
                AppWidgetManager m = getSystemService(AppWidgetManager.class);
                if (m == null || !m.isRequestPinAppWidgetSupported()) return false;
                return m.requestPinAppWidget(new ComponentName(MainActivity.this, MonthWidget.class), null, null);
            } catch (Exception e) {
                return false;
            }
        }
    }

    /** 17.12 (3): saving on Android 5–9 — the file waits while the phone's «save as» screen is open.
     *  18.12 (4): it waits in the app's cache folder, not in memory: on a 1–2 GB phone Android often closes the app
     *  behind that screen, and the file (kept only in memory) was lost — an empty file was left and deleted. */
    private static final int SAVE_REQ = 78;
    private static final String SAVE_NAME = "ruqya.saveName";
    private String pendingName;   // the file's name while the screen is open (kept over a restart, onSaveInstanceState)

    private java.io.File pendingFile() {
        return new java.io.File(getCacheDir(), "pending-save");
    }

    private static String mimeOf(String name) {
        return name != null && name.endsWith(".pdf") ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    }

    private boolean askWhere(final String name, final String mime, final byte[] data) {
        // called on the bridge's thread: the disk write here, not on the main thread
        try (java.io.FileOutputStream o = new java.io.FileOutputStream(pendingFile())) {
            o.write(data);
        } catch (Exception e) {
            return false;
        }
        runOnUiThread(() -> {
            try {
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(mime);
                i.putExtra(Intent.EXTRA_TITLE, name);
                pendingName = name;
                startActivityForResult(i, SAVE_REQ);
            } catch (Exception e) {
                pendingName = null;
                pendingFile().delete();
                saveDone("error");
            }
        });
        return true;
    }

    private void saveDone(final String how) {
        runOnUiThread(() -> {
            if (web != null) web.evaluateJavascript("window.ruqyaSaved&&window.ruqyaSaved('" + how + "')", null);
        });
    }

    private void openSaved(Uri uri, String mime, String name) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, mime);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(i);
        } catch (Exception e) {
            Toast.makeText(MainActivity.this, name, Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != SAVE_REQ) return;
        final String name = pendingName == null ? "" : pendingName, mime = mimeOf(name);
        pendingName = null;
        final java.io.File src = pendingFile();
        final Uri uri = data == null ? null : data.getData();
        if (result != RESULT_OK || uri == null) {
            new Thread(src::delete).start();
            saveDone("cancel");
            return;
        }
        new Thread(() -> {
            boolean ok = false;
            // the waiting file (also after Android closed the app behind the screen); copied, not read whole into memory
            try (java.io.InputStream in = new java.io.FileInputStream(src);
                 java.io.OutputStream o = getContentResolver().openOutputStream(uri, "w")) {
                if (o != null) {
                    byte[] buf = new byte[65536];
                    for (int n; (n = in.read(buf)) > 0; ) o.write(buf, 0, n);
                    ok = true;
                }
            } catch (Throwable e) {
                ok = false;
            }
            src.delete();
            if (!ok) {
                try { android.provider.DocumentsContract.deleteDocument(getContentResolver(), uri); } catch (Exception ignored) { }
            }
            final boolean done = ok;
            runOnUiThread(() -> {
                saveDone(done ? "ok" : "error");
                if (done) openSaved(uri, mime, name);
            });
        }).start();
    }

    /** 17.12 (3): is there a network now? When unsure — yes (the ordinary rules). */
    private boolean online() {
        try {
            android.net.ConnectivityManager cm = (android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            if (cm == null) return true;
            if (Build.VERSION.SDK_INT >= 23) {
                android.net.Network n = cm.getActiveNetwork();
                android.net.NetworkCapabilities c = n == null ? null : cm.getNetworkCapabilities(n);
                return c != null && c.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET);
            }
            @SuppressWarnings("deprecation")
            android.net.NetworkInfo i = cm.getActiveNetworkInfo();
            return i != null && i.isConnected();
        } catch (Exception e) {
            return true;
        }
    }

    /** 17.12 (3): without a network the app's page comes from the WebView's saved copy (the data from the page's
     *  own offline copy); with a network — the ordinary rules. Set back to ordinary when a page has finished. */
    private void pickCacheMode() {
        if (web != null) web.getSettings().setCacheMode(online() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);
    }

    /** WhatsApp Business first, then the ordinary WhatsApp (owner 17.11). */
    static final String[] WA_PACKAGES = {"com.whatsapp.w4b", "com.whatsapp"};

    /** wa.me / api.whatsapp.com links and the whatsapp: scheme. */
    static boolean isWhatsApp(Uri uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme();
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(java.util.Locale.ROOT);
        return "whatsapp".equals(scheme)
                || ("https".equals(scheme) && ("wa.me".equals(host) || "api.whatsapp.com".equals(host) || "www.whatsapp.com".equals(host)));
    }

    /** Returns true when the link was handed to another app. */
    private boolean handle(Uri uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme();
        // Only this app's own pages stay inside (other sites of the same GitHub account open outside).
        String path = uri.getPath() == null ? "" : uri.getPath();
        if ("https".equals(scheme) && HOST.equals(uri.getHost()) && (path.equals("/Ruqya") || path.startsWith("/Ruqya/"))) {
            // e.g. «Yenilə» on the offline page; not for a jump inside the page (no page load resets the mode then)
            if (uri.getFragment() == null) pickCacheMode();
            return false;
        }
        try {
            Intent intent;
            if ("intent".equals(scheme)) {
                // Only what a browser would allow: no named component, no selector, browsable targets only.
                intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                intent.addCategory(Intent.CATEGORY_BROWSABLE);
                intent.setComponent(null);
                if (Build.VERSION.SDK_INT >= 15) {
                    intent.setSelector(null);
                }
            } else {
                intent = new Intent(Intent.ACTION_VIEW, uri);
            }
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);   // no flags taken from the link itself
            // Owner 17.11: WhatsApp links (Wp, «Təsdiq») open WhatsApp Business first; without it the ordinary WhatsApp;
            // without both, whatever the phone offers (browser).
            if (isWhatsApp(uri)) {
                for (String pkg : WA_PACKAGES) {
                    try {
                        Intent wa = new Intent(Intent.ACTION_VIEW, uri);
                        wa.setPackage(pkg);
                        wa.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(wa);
                        return true;
                    } catch (ActivityNotFoundException notInstalled) {
                        // try the next one
                    }
                }
            }
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Bu linki açacaq proqram tapılmadı · Нет приложения для этой ссылки", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(this, "Linki açmaq olmadı · Не удалось открыть ссылку", Toast.LENGTH_LONG).show();
        }
        return true;
    }

    // 17.12 (3): the offline page was shown (its entry is cleared from history once the real page is back)
    private boolean offlineShown, offlinePending, onOfflinePage, mainFailed;

    private void showOffline(WebView view) {
        offlineShown = true;
        offlinePending = true;
        view.loadDataWithBaseURL(HOME, offline(), "text/html", "utf-8", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (pendingName != null) out.putString(SAVE_NAME, pendingName);
        if (web != null) {
            // 18.12 (4): Android 7+ closes the app when the saved state is over ~1 MB (TransactionTooLargeException); a
            // long history of the page could pass that — then nothing is kept and the page simply starts again
            Bundle s = new Bundle();
            web.saveState(s);
            android.os.Parcel p = android.os.Parcel.obtain();
            try {
                p.writeBundle(s);
                if (p.dataSize() < 300000) out.putAll(s);
            } catch (Throwable ignored) {
                // not kept: a fresh start of the page
            } finally {
                p.recycle();
            }
        }
    }

    /** 18.12 (4): the page and its timers end with the screen (Back on Android 5–11 closes it, the app's process stays):
     *  before, the old page kept running in memory next to the new one on the next opening. */
    @Override
    protected void onDestroy() {
        if (web != null) {
            ViewGroup parent = (ViewGroup) web.getParent();
            if (parent != null) parent.removeView(web);
            web.stopLoading();
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
