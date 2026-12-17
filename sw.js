/* Mərkəz — 08.12.2026 (owner): notifications are removed. This worker only cleans up after the old one that showed
   them: a browser that still has it installed fetches this new version, drops its push subscription, removes itself
   and shows nothing. The page (index.html ntfGone) does the same at its start. */
self.addEventListener("install", function () { self.skipWaiting(); });
/* 18.12 (4): iOS before 16.4 has no pushManager in a worker — the clean-up must not stop there before unregister() */
function subGone() {
  var pm = self.registration.pushManager;
  return (pm ? pm.getSubscription() : Promise.resolve(null))
    .then(function (s) { return s && s.unsubscribe(); })
    .then(null, function () {})
    .then(function () { return self.registration.unregister(); });
}
self.addEventListener("activate", function (e) {
  e.waitUntil(subGone());
});
/* a notice the server sent before the change: not shown (a browser may still require a notification for a push; the
   subscription is dropped above, so this happens at most once) */
self.addEventListener("push", function (e) {
  e.waitUntil(subGone());
});
