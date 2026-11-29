/* Mərkəz — service worker for notifications only (24.11.2026). It does not touch page loads (no fetch handler):
   it shows the notices the server sends (Web Push) and opens the app when one is tapped. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
/* 28.11 (owner): «тихие уведомления» — d.silent: no sound, no vibration. A message for a person who is looking at the
   app right now (a focused window) is shown inside the app, not as a notice — except on iPhone, where every push must
   show a notice (Safari takes the permission back otherwise). */
self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : "" }; }
  var ios = /iP(hone|ad|od)|Macintosh/.test(self.navigator && self.navigator.userAgent || "");
  var show = function () {
    var msg = /^m:/.test(d.tag || "");   /* 29.11: a message notice opens Mesajlar */
    var o = { body: d.body || "", tag: d.tag || undefined, icon: "icon-192.png", badge: "icon-192.png", data: { url: d.url || (msg ? "./#msg" : "./"), msg: msg }, silent: !!d.silent };
    if (!d.silent) o.vibrate = [150, 80, 150];
    return self.registration.showNotification(d.title || "Mərkəz", o);
  };
  e.waitUntil(ios || !/^m:/.test(d.tag || "") ? show() : self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if (cs[i].focused && cs[i].visibilityState === "visible") return null;
    return show();
  }, show));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || "./", msg = !!(e.notification.data && e.notification.data.msg) || /^m:/.test(e.notification.tag || "");
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if ("focus" in cs[i]) { if (msg) try { cs[i].postMessage({ open: "msg" }); } catch (x) { } return cs[i].focus(); }
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});
