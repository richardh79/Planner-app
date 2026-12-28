"""Checks the cloud runner's decisions without touching the network: python3 tests/cloud.unit.py"""
import datetime, importlib.util, os, sys
spec = importlib.util.spec_from_file_location("run", os.path.join(os.path.dirname(__file__), "..", "cloud", "run.py"))
run = importlib.util.module_from_spec(spec); spec.loader.exec_module(run)
TZ = run.TZ; fails = 0
def ok(c, m):
    global fails
    print(("PASS " if c else "FAIL ") + m); fails += (not c)
t = lambda h, m=0, d=14: datetime.datetime(2026, 12, d, h, m, tzinfo=TZ)
ok(run.stale_minutes(t(10), t(10, 30)) is None, "30 minutes is fresh")
ok(run.stale_minutes(t(10), t(10, 34)) == 34, "34 minutes is old")
ok(run.stale_minutes(None, t(10)) is None, "no PC time, no alert")
ok(run.watch_decision([], 40, t(10)) == "alert", "first outage in the day alerts")
ok(run.watch_decision([], 40, t(2)) == "wait", "an outage at 2 am waits for morning")
ok(run.watch_decision([], 40, t(23, 5)) == "wait", "23:05 is quiet")
ok(run.watch_decision([], 40, t(7)) == "alert", "07:00 alerts")
ok(run.watch_decision([{"kind": "pc-down"}], 90, t(11)) is None, "one alert per outage")
ok(run.watch_decision([{"kind": "pc-down"}], None, t(11)) == "up", "back up is noted")
ok(run.watch_decision([{"kind": "pc-down"}, {"kind": "pc-up"}], 40, t(12)) == "alert", "a new outage alerts again")
ok(run.watch_decision([{"kind": "pc-up"}], None, t(12)) is None, "fresh and up: nothing")
ok(not run.brief_due("today", t(6, 30), False), "no brief before 06:37")
ok(run.brief_due("today", t(6, 40), False), "brief from 06:37")
ok(not run.brief_due("today", t(9), True), "one brief a day")
ok(run.brief_due("week", t(8, 0, 19), False), "week brief on Saturday from 07:37")
ok(not run.brief_due("week", t(8, 0, 18), False), "no week brief on Friday")

# Reminders. The routines and the place (Makkah, a public reference point) are made up for the test.
import json, shutil, subprocess, tempfile
life = run.life; HERE = os.path.dirname(os.path.abspath(__file__))
def times(d, r=False): return life.prayer_times(d, 21.4225, 39.8262, 3, r)
if shutil.which("node"):
    js = open(os.path.join(HERE, "..", "life.js"), encoding="utf-8").read()
    fn = js[js.index("function prayerTimes"):js.index("function isRamadan")]
    days = [datetime.date(2026, 1, 1) + datetime.timedelta(days=k * 9) for k in range(80)]
    out = subprocess.run(["node", "-e", fn + "console.log(JSON.stringify(%s.map(d=>prayerTimes(d[0],d[1],d[2],21.4225,39.8262,3,false))))" % json.dumps([[d.year, d.month, d.day] for d in days])],
                         capture_output=True, text=True).stdout
    ok(json.loads(out) == [times(d) for d in days], "the app and the cloud give the same prayer times on 80 days")
ok(times(datetime.date(2026, 3, 1), True)["isha"] - times(datetime.date(2026, 3, 1), True)["maghrib"] == 120, "Isha is 120 minutes after Maghrib in Ramadan")
ok(life.is_ramadan(datetime.date(2026, 3, 1)) and not life.is_ramadan(datetime.date(2026, 12, 14)), "Ramadan 1447 is recognised")
with tempfile.TemporaryDirectory() as tmp:
    f = os.path.join(tmp, "life.jsonl")
    rows = [{"op": "conf", "v": {"lat": 21.4225, "lng": 39.8262}}, {"op": "set", "id": "w", "n": "Walk", "kind": "routine", "days": [1], "start": "07:30", "remind": True},
            {"op": "set", "id": "m", "n": "Read", "kind": "routine", "days": [1], "start": "asr+20", "remind": True}, {"op": "set", "id": "q", "n": "Quiet", "kind": "routine", "days": [1], "start": "07:30"}]
    def write(r): open(f, "w", encoding="utf-8").write("\n".join(map(json.dumps, r)) + "\nnot json\n")
    write(rows)
    ok([x[1] for x in life.due(f, t(7, 20), set())] == ["Walk"], "a reminder goes out just before its time, and only where asked for")
    ok(life.due(f, t(7, 0), set()) == [] and life.due(f, t(7, 50), set()) == [], "not half an hour early, not twenty minutes late")
    ok(life.due(f, t(7, 20), {"w#2026-12-14#start"}) == [], "a reminder is sent once")
    ok(life.due(f, t(7, 20, 15), set()) == [], "nothing on a day it is not set for")
    mg = times(datetime.date(2026, 12, 14))["asr"] + 20
    ok([x[2] for x in life.due(f, t(mg // 60, mg % 60), set())] == ["%02d:%02d" % (mg // 60, mg % 60)], "a time tied to a prayer follows it")
    write(rows + [{"op": "done", "id": "w", "day": "2026-12-14"}]); ok(life.due(f, t(7, 20), set()) == [], "nothing for a routine already ticked")
with tempfile.TemporaryDirectory() as tmp:
    f = os.path.join(tmp, "life.jsonl")
    bad = [{"op": "set", "id": "b1", "n": "Bad", "kind": "routine", "days": 5, "start": "07:30", "remind": True}, {"op": "set", "id": ["x"], "n": "Bad"}, {"op": "done", "id": "b1", "day": []}, {"op": "conf", "v": "x"}]
    open(f, "w", encoding="utf-8").write("\n".join(map(json.dumps, bad + [{"op": "set", "id": "w", "n": "Walk", "kind": "routine", "days": [1], "start": "07:30", "remind": True}])))
    ok([x[1] for x in life.due(f, t(7, 20), set())] == ["Walk"], "one bad line does not stop the other reminders")
# Hijri days, dated events and the evening before. All made up.
D = datetime.date
if shutil.which("node"):
    q = "const f=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{day:'numeric',month:'numeric',timeZone:'UTC'});const o=[];for(let i=0;i<7000;i++)o.push(f.format(new Date(Date.UTC(2026,5,16)+i*864e5)).match(/\\d+/g).slice(0,2).map(Number));console.log(JSON.stringify(o))"
    out = json.loads(subprocess.run(["node", "-e", q], capture_output=True, text=True).stdout)
    ok(out == [list(life.hijri(D(2026, 6, 16) + datetime.timedelta(days=i))) for i in range(7000)], "the Hijri date agrees with the browser engine on 7,000 days")
fast = {"id": "f", "n": "Fast", "kind": "routine", "days": [4], "hd": [3, 23], "hm": [2], "fast": True, "remind": True, "al": "eve 22:00"}
first = lambda m, d: next(x for x in (D(2027, 1, 1) + datetime.timedelta(days=i) for i in range(400)) if life.hijri(x) == (m, d))
ok(life.due_on(fast, first(4, 23)) and life.due_on(fast, first(2, 20)), "a routine falls on its Hijri days and through its Hijri month")
ok(not any(life.due_on(dict(fast, days=list(range(7))), first(m, d)) for m, d in ((10, 1), (12, 10), (12, 11), (12, 12), (12, 13))), "never a fast on the Eids or 11 to 13 Dhul Hijjah")
if shutil.which("node"):
    a, b = js.index("var HMONTHS"), js.index("function dueOn")
    fn = "function isoDay(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}" + js[a:js.index("function timesOn")] + js[b:js.index("/* When to remind")]
    q = fn + "const it=%s;const o=[];for(let i=0;i<1500;i++)o.push(dueOn(it,new Date(2026,6,1+i,12)));console.log(JSON.stringify(o))" % json.dumps(fast)
    out = json.loads(subprocess.run(["node", "-e", q], capture_output=True, text=True).stdout)
    ok(out == [life.due_on(fast, D(2026, 7, 1) + datetime.timedelta(days=i)) for i in range(1500)], "the app and the alarm agree on the days of a routine for 1,500 days")
# A routine that rests, and a book: the alarm and the app agree, and the alarm ignores books.
rested = {"id": "r", "n": "Rest test", "kind": "routine", "days": list(range(7)), "rest": [["2026-08-05", "2026-08-10"]], "remind": True, "start": "07:30"}
ok(not life.due_on(rested, D(2026, 8, 9)) and life.due_on(rested, D(2026, 8, 10)) and life.due_on(rested, D(2026, 8, 11)), "a routine that rests is not due before its rest day and is due again on it")
ok(life.due_on(rested, D(2026, 8, 4)) and not life.due_on(rested, D(2026, 8, 5)), "the days before the rest are due as ever")
ok(all(life.due_on(dict(rested, rest=x), D(2026, 8, 9)) for x in ("not a day", "", None, [], [None], [["x", "y"]], [["2026-08-05"]])), "a rest that is not a day is ignored")
if shutil.which("node"):
    q = fn + "const it=%s;const o=[];for(let i=0;i<1500;i++)o.push(dueOn(it,new Date(2026,6,1+i,12)));console.log(JSON.stringify(o))" % json.dumps(rested)
    out = json.loads(subprocess.run(["node", "-e", q], capture_output=True, text=True).stdout)
    ok(out == [life.due_on(rested, D(2026, 7, 1) + datetime.timedelta(days=i)) for i in range(1500)], "the app and the alarm agree on a routine that rests (1,500 days)")
with tempfile.TemporaryDirectory() as tmp:
    f = os.path.join(tmp, "life.jsonl")
    book = {"op": "set", "id": "bk", "n": "A book", "kind": "book", "pages": 300, "of": "cert", "url": "https://example.com/b", "remind": True, "days": [1], "start": "07:30", "al": "start-10"}
    rr = dict(rested, op="set", days=[1], rest=[["2026-12-01", "2026-12-21"]])
    open(f, "w", encoding="utf-8").write("\n".join(map(json.dumps, [{"op": "conf", "v": {"lat": 21.4225, "lng": 39.8262}}, book, rr, {"op": "log", "id": "bk", "day": "2026-12-14", "v": 40, "min": 25}])) + "\n")
    ok(life.due(f, t(7, 20), set()) == [] and life.plan(f, datetime.date(2026, 12, 14)) == [], "a book never rings, and a routine that rests rings nothing before its rest day")
    open(f, "w", encoding="utf-8").write("\n".join(map(json.dumps, [{"op": "conf", "v": {"lat": 21.4225, "lng": 39.8262}}, book, dict(rr, rest=[["2026-12-01", "2026-12-14"]])])) + "\n")
    ok([x[1] for x in life.due(f, t(7, 20), set())] == ["Rest test"], "the same routine rings on its rest day, and the book still does not")
import importlib
alarm = importlib.import_module("alarm")
with tempfile.TemporaryDirectory() as tmp:
    os.makedirs(os.path.join(tmp, "data")); f = os.path.join(tmp, "data", "life.jsonl"); st = os.path.join(tmp, "sent.json")
    def write(r): open(f, "w", encoding="utf-8").write("\n".join(map(json.dumps, r)) + "\n")
    ev = {"op": "set", "id": "e", "n": "Test day", "kind": "event", "date": "2026-12-16", "start": "10:00", "remind": True, "al": "eve 20:00, start-60"}
    write([ev, dict(fast, op="set")])
    ok([(m, x) for m, k, n, x in life.plan(f, D(2026, 12, 15))] == [(1200, "Tomorrow 10:00")], "an event reminds the evening before")
    ok([(m, n) for m, k, n, x in life.plan(f, D(2026, 12, 16))] == [(540, "Test day"), (1320, "Fast")], "and an hour before; a Thursday fast reminds on Wednesday evening")
    rang, up = [], [True]
    def ring(d, k, n, x): rang.append((n, x)); return up[0]
    c = alarm.Clock(tmp, st, ring)
    ok(c.step(t(8, 59, 16)) == 0 and c.step(t(9, 0, 16)) == 1 and c.step(t(9, 1, 16)) == 0 and rang == [("Test day", "10:00")], "the alarm rings at its minute, once")
    ok(alarm.Clock(tmp, st, ring).step(t(9, 2, 16)) == 0, "a restart does not ring it again")
    write([ev, {"op": "set", "id": "n", "n": "New", "kind": "routine", "days": [3], "start": "09:30", "remind": True}])
    up[0] = False; ok(c.step(t(9, 30, 16)) == 0 and rang[-1][0] == "New", "something added the same day is picked up")
    up[0] = True; ok(c.step(t(9, 35, 16)) == 1, "a send that failed is tried again")
    write([ev]); c2 = alarm.Clock(tmp, os.path.join(tmp, "other.json"), ring); k = life.plan(f, D(2026, 12, 16))[0][1]
    open(os.path.join(tmp, "data", "cloud.jsonl"), "w").write(json.dumps({"kind": "life", "key": k}) + "\n")
    ok(c2.step(t(9, 5, 16)) == 0, "what the cloud job already sent does not ring again")
    write([ev]); os.remove(f); c.step(t(9, 40, 16)); ok(len(c.list) == 2, "the list survives the file being swapped")
    lk = alarm.only_one(os.path.join(tmp, "lock")); ok(lk and alarm.only_one(os.path.join(tmp, "lock")) is None, "one copy at a time"); lk.close()
# Reminders for something that starts early, and one tag for each reminder
with tempfile.TemporaryDirectory() as tmp:
    f2 = os.path.join(tmp, "life.jsonl")
    def w2(r): open(f2, "w", encoding="utf-8").write("\n".join(map(json.dumps, r)) + "\n")
    early = {"op": "set", "id": "ea", "n": "Early start", "kind": "event", "date": "2026-12-16", "start": "00:30", "remind": True, "al": "start-60"}
    w2([early])
    ok([(m, x) for m, k, n, x in life.plan(f2, D(2026, 12, 15))] == [(1410, "Tomorrow 00:30")], "60 minutes before something at 00:30 rings on the evening before, at 23:30")
    ok(life.plan(f2, D(2026, 12, 16)) == [], "and not again on the day itself")
    ok([x[1] for x in life.due(f2, t(0, 10, 16), set())] == ["Early start"], "a run that comes after midnight, before the thing starts, still sends the evening reminder once, late")
    ok(life.due(f2, t(0, 10, 16), {"ea#2026-12-16#start-60"}) == [] and life.due(f2, t(0, 10, 16), set())[0][0] == "ea#2026-12-16#start-60", "it uses the evening's own key, so it is not sent twice")
    ok(life.due(f2, t(0, 40, 16), set()) == [], "but not once the thing has started")
    ok(life.due(f2, t(0, 10, 16), set(), t(23, 31, 15)) == [] and life.due(f2, t(0, 10, 16), set(), t(23, 30, 15)) == [], "a PC heard from at 23:30 or later rang it itself: the cloud does not ring it again")
    ok([x[1] for x in life.due(f2, t(0, 10, 16), set(), t(23, 29, 15))] == ["Early start"], "a PC last heard from before 23:30 did not: the cloud sends it")
    ok([x[1] for x in life.due(f2, t(23, 25, 15), set())] == ["Early start"], "the cloud's spare sends it in its own window")
    rt = dict(early, id="rt", start="00:20", al="start-30, start-5, eve 21:00"); w2([rt])
    ok(sorted(m for m, k, n, x in life.plan(f2, D(2026, 12, 15))) == [1260, 1430] and [m for m, k, n, x in life.plan(f2, D(2026, 12, 16))] == [15], "a few reminders of one early item: the evening one and the one before midnight on the day before, the one after midnight on the day itself")
    os.makedirs(os.path.join(tmp, "scripts"))
    open(os.path.join(tmp, "scripts", "push.py"), "w").write('APP = "https://x/"\ndef load_vapid(): return (1, 2)\ndef devices(): return [{"endpoint": "https://e/x", "keys": {"p256dh": "a", "auth": "b"}, "device": "phone"}]\ndef encrypt(b, p, a): return b\ndef vapid_header(e, v, p): return "v"\n')
    sent = []
    class Resp:
        status = 201
        def __enter__(self): return self
        def __exit__(self, *a): return False
    real = life.urllib.request.urlopen; life.urllib.request.urlopen = lambda req, timeout=0: (sent.append(json.loads(req.data)), Resp())[1]
    try:
        life.ring(tmp, "rt#2026-12-16#start-30", "Early", "x"); life.ring(tmp, "rt#2026-12-16#start-5", "Early", "x"); life.ring(tmp, "rt#2026-12-16#eve 21:00", "Early", "x")
    finally: life.urllib.request.urlopen = real
    tags = [m["tag"] for m in sent]
    ok(len(tags) == 3 and len(set(tags)) == 3 and all(x.startswith("life-") for x in tags), "each reminder of one item has its own tag (%s)" % tags)
wf = open(os.path.join(HERE, "..", ".github", "workflows", "planner-cloud.yml"), encoding="utf-8").read()
import re as _re
pins = _re.findall(r"pip install[^\n]*", wf)
ok(pins and all(len(_re.findall(r'"[A-Za-z]+==\d', p)) == 3 for p in pins), "every package the cloud job installs is pinned to one version, with the two it needs under it")
_i = wf.index("pip install"); _s = wf.rfind("- name:", 0, _i); _e = wf.find("\n      - ", _i); _r = wf.index("- name: Run the jobs")
ok("secrets." not in wf[_s:_e] and "GH_TOKEN" not in wf[_s:_e] and "- name: Install" in wf[_s:_e] and _r > _e and "pip install" not in wf[_e:], "the install step has no secret in its environment, and the run step installs nothing")
ok(wf.index("setup-python@") < _i < wf.index("repository: richardh79/Planner"), "the packages are installed before the private data is checked out")
src = open(os.path.join(HERE, "..", "cloud", "run.py"), encoding="utf-8").read()
ok("at, sent, heard) if pc_off" in src, "the cloud job hands over when the PC was last heard from")
ok("if pc_off else []" in src, "the cloud sends reminders only while the PC is quiet")
ok("%d sent" not in src and "LIFE_SECONDS - (time.monotonic()" in src, "the public log never says how many reminders went out")
ok(life.due("no-such-file", t(9), set()) == [], "no file, no reminders")
sys.exit(1 if fails else 0)
