/* Planner service worker.
   Shell is cached so the app opens instantly and works with no signal.
   Data is never cached here; it lives in localStorage, written by core.js. */
var CACHE = "planner-v71";
var SHELL = [
  "./planner.html",
  "./planner.css?v=13",
  "./skypick.js?v=1",
  "./star.css?v=7",
  "./star2.css?v=1",
  "./balance.css?v=1",
  "./balance.js?v=1",
  "./dash.css?v=1",
  "./dash.js?v=2",
  "./planner.js?v=29",
  "./life.js?v=5",
  "./game.js?v=4",
  "./cosmos.js?v=1",
  "./sky.js?v=5",
  "./sky2.js?v=1",
  "./trail.js?v=1",
  "./trail2.js?v=1",
  "./flight.js?v=5",
  "./path.js?v=1",
  "./star.js?v=11",
  "./star2.js?v=1",
  "./gameui.js?v=7",
  "./pm.js?v=3",
  "./core.js?v=39",
  "./manifest.webmanifest",
  "./desktop.webmanifest",
  "./star-192.png",
  "./star-512.png"
];

self.addEventListener("install", function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).catch(function(){}));
});

self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.map(function(k){ return k===CACHE?null:caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener("fetch", function(e){
  var url = e.request.url;
  // Never touch the GitHub API. Those calls must always be live or fail honestly.
  if (url.indexOf("api.github.com") !== -1) return;
  // The version marker and the repair page are how a stale copy learns it is
  // stale, so they are never served from here.
  if (url.indexOf("version.json") !== -1 || url.indexOf("update.html") !== -1) return;
  if (e.request.method !== "GET") return;
  // A page load asks the network first and skips the browser's own cache, so a
  // new build is picked up on the next open rather than the next ten minutes.
  var req = (e.request.mode === "navigate")
    ? new Request(e.request.url, {cache:"no-store", credentials:"same-origin", redirect:"follow"})
    : e.request;
  e.respondWith(
    fetch(req).then(function(r){
      if (r && r.status === 200 && r.type === "basic") {
        var copy = r.clone();
        caches.open(CACHE).then(function(c){ c.put(e.request, copy); }).catch(function(){});
      }
      return r;
    }).catch(function(){
      return caches.match(e.request).then(function(m){
        if (m) return m;
        return caches.match("./planner.html");
      });
    })
  );
});

/* Notifications. The workflows in the private repository send them; this only
   shows them and opens the right screen when one is tapped. */
self.addEventListener("push", function(e){
  var d={};
  try{ d = e.data ? e.data.json() : {}; }catch(err){ d = {title:"Planner", body: e.data ? e.data.text() : ""}; }
  e.waitUntil(self.registration.showNotification(d.title || "Planner", {
    body: d.body || "", tag: d.tag || "planner", renotify: true,
    icon: "star-192.png", badge: "star-192.png", data: {url: d.url || "./"}
  }));
});

self.addEventListener("notificationclick", function(e){
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || "./";
  var base = url.split("#")[0];
  e.waitUntil(self.clients.matchAll({type:"window", includeUncontrolled:true}).then(function(cs){
    for (var i=0; i<cs.length; i++) {
      if (cs[i].url.split("#")[0] === base && "focus" in cs[i]) {
        return cs[i].focus().then(function(c){ return c && c.navigate ? c.navigate(url) : c; }).catch(function(){});
      }
    }
    return self.clients.openWindow(url);
  }));
});
