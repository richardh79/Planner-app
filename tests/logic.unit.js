// Block-assignment keys survive a timetable edit.   node tests/logic.unit.js
const fs=require("fs");
function grab(file, startMark, endMark){ const s=fs.readFileSync(require("path").join(__dirname,"..",file),"utf8"); const a=s.indexOf(startMark); const b=s.indexOf(endMark,a); return s.slice(a,b); }
let fail=0; const check=(n,ok,d)=>{ if(!ok) fail++; console.log((ok?"PASS ":"FAIL ")+n+(ok?"":"  "+d)); };
for (const file of ["core.js"]) {
  console.log("== "+file);
  // plan key
  const code=grab(file,"/* A day's blocks are a list","function planned")+"function planned(dateStr, blockIx){ return plan[dateStr+\"#\"+blockId(dateStr,blockIx)]||\"\"; }\n"+
    "function assignKey(d,ix){ return d+\"#\"+blockId(d,ix); }\nreturn {planned:planned, setPlan:function(k,v){plan[k]=v;}, key:assignKey, setBoard:function(b){board=b;}};";
  const mk=new Function("var board={week:[[],[],[],[],[],[],[]]}; var plan={};\n"+code)();
  const day=[["09","A","",'x',480,540,1],["13","B","",'x',780,900,1],["14","C","",'x',840,1260,1]];
  const wed="2026-10-21"; // a Wednesday = index 3
  const board={week:[[],[],[],JSON.parse(JSON.stringify(day)),[],[],[]]}; mk.setBoard(board);
  mk.setPlan(mk.key(wed,2),"thread-for-C");
  check("assignment found at its block", mk.planned(wed,2)==="thread-for-C");
  // a new block is added at 10:00: C moves from index 2 to 3
  board.week[3].splice(1,0,["10","New","",'x',600,660,1]);
  check("after a block is inserted, C still has its thread", mk.planned(wed,3)==="thread-for-C", mk.planned(wed,3));
  check("and the new block at C's old index does not inherit it", mk.planned(wed,2)==="", mk.planned(wed,2));
}

/* Forecast dates: hidden when before today or more than 183 days out, unless the PC's flag decides.   (planner.js) */
{
  console.log("== planner.js forecast");
  const src=fs.readFileSync(require("path").join(__dirname,"..","planner.js"),"utf8");
  const pick=(a,b)=>{ const i=src.indexOf(a); return src.slice(i,src.indexOf(b,i)); };
  const code=pick("function plDay","function fmtS")+pick("function dd(","function plToast")+pick("function recOf","function isClosed")+pick("function fcDate","function agoLocal");
  const day=n=>{ const d=new Date(Date.now()+n*86400000); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
  const fc=new Function("localDay",code+"\nreturn fcDate;")(()=>day(0));
  const row=(dates,p85)=>({p:{p85:p85,rec:{dates:dates}}});
  check("a near date shows (no flag)", fc(row({p50:day(10)}),"p50")===day(10));
  check("today shows", fc(row({p85:day(0)}),"p85")===day(0));
  check("a past date is hidden (no flag)", fc(row({p85:day(-1)}),"p85")===null);
  check("183 days out shows", fc(row({p85:day(183)}),"p85")===day(183));
  check("184 days out is hidden (no flag)", fc(row({p85:day(184)}),"p85")===null);
  check("flag true hides a near date", fc(row({p85:day(5),forecast_hidden:true}),"p85")===null);
  check("flag true hides the row's own p85", fc(row({forecast_hidden:true}),"p85")===null && fc({p:{p85:day(5),rec:{dates:{forecast_hidden:true}}}},"p85")===null);
  check("flag false shows a date the rule would hide", fc(row({p85:day(300),forecast_hidden:false}),"p85")===day(300));
  check("the row's p85 is the fallback", fc({p:{p85:day(7),rec:{dates:{}}}},"p85")===day(7));
  check("no date gives null", fc(row({}),"p50")===null);
}
/* Card labels, "Running now" and the old to-do rule.   (planner.js) */
{
  console.log("== planner.js labels and running now");
  const src=fs.readFileSync(require("path").join(__dirname,"..","planner.js"),"utf8");
  const pick=(a,b)=>{ const i=src.indexOf(a); return src.slice(i,src.indexOf(b,i)); };
  const code=pick("function plCap","function domOf")+pick("function runningNow","function journalWaits");
  const td="2026-12-10";
  const m=new Function("localDay",code+"\nreturn {dLabel:dLabel, runningNow:runningNow, workedToday:workedToday};")(()=>td);
  const L=m.dLabel;
  check("a short question shows whole", L("Does anyone on the team read French?")==="Does anyone on the team read French", L("Does anyone on the team read French?"));
  const long="Should the first paper be sent to the second journal now or kept until the co-author has replied?";
  check("a long question uses the session's own label", L(long,"Send or hold")==="Send or hold");
  const cutL=L(long);
  check("a long question with no label is cut on a word boundary with an ellipsis", /\u2026$/.test(cutL) && cutL.length<=50 && long.indexOf(cutL.slice(0,-1))===0 && /\s/.test(long.charAt(cutL.length-1)), cutL);
  const w62="Reconcile the registration of both cohorts before running the comparison tonight";
  const c62=L(w62);
  check("a cut never lands inside a word", /\u2026$/.test(c62) && w62.indexOf(c62.slice(0,-1))===0 && /\s/.test(w62.charAt(c62.length-1)), c62);
  check("a short word early in the text still cuts on a word boundary", /^Ab\u2026$/.test(L("ab cdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrst uvw")), L("ab cdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrst uvw"));
  check("one over-long word is cut inside with an ellipsis", L("x".repeat(70)).length===48 && /\u2026$/.test(L("x".repeat(70))));
  check("the session's label is capitalised and capped", L(long,"send or hold")==="Send or hold" && L(long,"word ".repeat(30)).length<=40 && /\u2026$/.test(L(long,"word ".repeat(30))));
  check("no label and no text gives Decision", L("")==="Decision");
  check("the label starts with a capital", L("send it now")==="Send it now");
  const row=(state,seen)=>({p:{window:{state:state,last_seen:seen}}});
  const live=[row("working",td+"T09:00"),row("idle",td+"T05:00"),row("idle","2026-12-09T22:00"),row("off",null),{p:{}}];
  check("Running now holds busy windows only", m.runningNow(live).length===1 && m.runningNow(live)[0].p.window.state==="working");
  const wt=m.workedToday(live);
  check("Working today holds busy windows and idle ones heard today", wt.length===2 && wt[0].p.window.state==="working" && wt[1].p.window.last_seen===td+"T05:00");
  check("an idle window from yesterday is not in either list", wt.indexOf(live[2])<0 && m.runningNow(live).indexOf(live[2])<0);
}
process.exit(fail?1:0);
