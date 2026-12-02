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
process.exit(fail?1:0);
