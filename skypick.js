"use strict";
/* Two skies for a while. Today's one is the rule; the new one is on trial on the devices where it was switched on (More, "The sky").
   planner.html names this file twice: in its head for the style, and where the scripts stand for the scripts. Each time it writes the tags
   of one set and never of both. When one of them has won, the other set and this file go. Keep the numbers the same as in sw.js. */
(function(){
  var v = "", n = 0; if(window.SKY_NEW == null){
    /* the way back when the new one cannot even start: after three openings in a row without one picture of it (star2.js, sRuns), the fourth turns it off */
    try{ v = localStorage.getItem("pl.newsky") || ""; if(v === "1"){ n = +localStorage.getItem("pl.newsky.try") || 0; if(n >= 3){ v = "0"; n = -1; localStorage.setItem("pl.newsky", "0"); } localStorage.setItem("pl.newsky.try", String(n + 1)); } }catch(e){}
    window.SKY_NEW = v === "1"; document.write('<link rel="stylesheet" href="' + (window.SKY_NEW ? "star2.css?v=1" : "star.css?v=7") + '">'); return;
  }
  (window.SKY_NEW ? ["cosmos.js?v=1", "sky2.js?v=1", "trail2.js?v=1", "flight.js?v=5", "path.js?v=1", "star2.js?v=1"] : ["sky.js?v=5", "trail.js?v=1", "flight.js?v=5", "path.js?v=1", "star.js?v=11"])
    .forEach(function(f){ document.write('<script src="' + f + '"><\/script>'); });
})();
