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
sys.exit(1 if fails else 0)
