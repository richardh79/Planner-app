#!/usr/bin/env python3
"""The alarm clock for his reminders, on his own PC.

    python cloud/alarm.py --data DIR [--list]

DIR is the private data checkout, which the Planner runner keeps up to date. The day's list is made once, after
midnight, and made again when data/life.jsonl changes. Then the program waits for the next time and rings it on his
devices (cloud/life.py). A time missed while the PC slept still rings within LATE minutes. One copy runs at a time, so
the Windows task may start it again every few minutes. --list prints today's list and stops.
"""
import argparse, datetime, json, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import life

LATE, TICK, WAKE = 20, 15, 90            # minutes a missed one may still ring; seconds between looks at the clock;
                                         # seconds to wait after a sleep, so that git brings what the cloud job sent
HOME = os.path.join(os.path.expanduser("~"), ".planner-alarm")


class Clock:
    def __init__(self, data, state, ring=life.ring):
        self.data, self.path, self.state, self.ring = data, os.path.join(data, "data", "life.jsonl"), state, ring
        self.sig, self.list, self.tried = None, [], {}
        try:
            with open(state, encoding="utf-8") as f: self.sent = dict(json.load(f))
        except (OSError, ValueError, TypeError): self.sent = {}

    def refresh(self, now):
        try: st = os.stat(self.path)
        except OSError: st = None                       # git is swapping the file, or there is none yet
        if st is None and self.sig and self.sig[0] == now.date(): return
        sig = (now.date(), st and (st.st_mtime_ns, st.st_size))
        if sig == self.sig: return
        self.list, self.sig = life.plan(self.path, now.date(), now.utcoffset().total_seconds() / 3600), sig

    def by_cloud(self):
        """The keys the cloud job sent while this PC was off."""
        out = set()
        try:
            with open(os.path.join(self.data, "data", "cloud.jsonl"), encoding="utf-8") as f:
                for ln in f:
                    try: o = json.loads(ln)
                    except ValueError: continue
                    if isinstance(o, dict) and o.get("kind") == "life": out.add(str(o.get("key")))
        except (OSError, ValueError): pass
        return out

    def step(self, now):
        """Ring what is due; returns how many rang."""
        self.refresh(now)
        m, n = now.hour * 60 + now.minute, 0
        for at, key, name, text in self.list:
            if not 0 <= m - at <= LATE or key in self.sent or self.tried.get(key) == m: continue      # one try a minute
            if key in self.by_cloud(): continue
            self.tried[key] = m
            try: ok = self.ring(self.data, key, name, text)
            except Exception: ok = False                # no network, no keys: tried again on the next look
            if ok: self.sent[key] = now.date().isoformat(); n += 1; self.save(now)
        return n

    def save(self, now):
        old = (now.date() - datetime.timedelta(days=3)).isoformat()
        self.sent = {k: v for k, v in self.sent.items() if v >= old}
        with open(self.state + ".new", "w", encoding="utf-8") as f: json.dump(self.sent, f)
        os.replace(self.state + ".new", self.state)


def only_one(path):
    """Hold a lock for as long as this copy lives; None when another copy has it."""
    f = open(path, "a+")
    try:
        if os.name == "nt":
            import msvcrt
            f.seek(0); msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        f.close(); return None
    return f


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    now = lambda: datetime.datetime.now().astimezone()
    if a.list:
        for m, _, name, text in life.plan(os.path.join(a.data, "data", "life.jsonl"), now().date(), now().utcoffset().total_seconds() / 3600):
            print("%02d:%02d  %s  %s" % (m // 60, m % 60, name, text))
        return 0
    os.makedirs(HOME, exist_ok=True)
    lock = only_one(os.path.join(HOME, "lock"))
    if not lock: return 0
    clock = Clock(a.data, os.path.join(HOME, "sent.json"))
    last = 0
    while True:
        if time.time() - last > 120: time.sleep(WAKE)   # just started, or the PC slept
        last = time.time()
        try: clock.step(now())
        except Exception as e:                          # one bad moment does not stop the clock
            with open(os.path.join(HOME, "alarm.log"), "w", encoding="utf-8") as f: f.write("%s %s\n" % (now().isoformat(timespec="seconds"), type(e).__name__))
        time.sleep(TICK)


if __name__ == "__main__":
    sys.exit(main())
