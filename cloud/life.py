#!/usr/bin/env python3
"""Which reminders are due now, from data/life.jsonl in the private data checkout.

This file is public and holds no routine and no place. The prayer sums are the same as prayerTimes() in life.js
(Umm al-Qura: Fajr at 18.5 degrees, Isha 90 minutes after Maghrib, 120 in Ramadan). tests/cloud.unit.py checks that
the two agree. cloud/alarm.py on his PC rings each reminder at its minute. GitHub starts its scheduled job late, often
by hours, so the cloud job is only the spare for when the PC is off: it sends what falls from AHEAD minutes ahead to
LATE minutes behind the moment it runs.
"""
import bisect, datetime, importlib.util, json, math, os, re, urllib.request

AHEAD, LATE = 12, 15


def load(path):
    items, conf, done = {}, {}, set()
    try:
        with open(path, encoding="utf-8") as f: lines = f.read().splitlines()
    except FileNotFoundError:
        return items, conf, done
    for ln in lines:
        try: o = json.loads(ln)
        except ValueError: continue
        if not isinstance(o, dict): continue
        op, i = o.get("op"), o.get("id")
        if op != "conf" and not isinstance(i, str): continue
        if op == "conf": conf.update(o["v"] if isinstance(o.get("v"), dict) else {})
        elif op == "set" and i: items.setdefault(i, {"id": i}).update({k: v for k, v in o.items() if k not in ("op", "at")})
        elif op == "drop": items.pop(i, None)
        elif op == "done": (done.discard if o.get("undo") else done.add)((i, str(o.get("day"))))
    return items, conf, done


# Month lengths of the Umm al-Qura calendar, 1448 to 1467, one bit a month (1 is 30 days). tests/cloud.unit.py checks
# them against the calendar in the browser engine.
HIJRI0, HIJRI_BITS = datetime.date(2026, 6, 16), 0x5b52b6a56e4db25b52b6a5ad2ae92f49764b6a56acad655d49da4dd16d95
MONTHS = [0]
for _i in range(240): MONTHS.append(MONTHS[-1] + 29 + (HIJRI_BITS >> (239 - _i) & 1))


def hijri(d):
    """(month, day) in the Umm al-Qura calendar; outside the table, the arithmetic calendar, which can be a day off."""
    n = (d - HIJRI0).days
    if 0 <= n < MONTHS[-1]:
        i = bisect.bisect_right(MONTHS, n) - 1
        return i % 12 + 1, n - MONTHS[i] + 1
    jd = d.toordinal() + 1721424.5
    l = math.floor(jd + .5) - 1948440 + 10632
    n = (l - 1) // 10631
    l = l - 10631 * n + 354
    j = ((10985 - l) // 5316) * ((50 * l) // 17719) + (l // 5670) * ((43 * l) // 15238)
    l = l - ((30 - j) // 15) * ((17719 * j) // 50) - (j // 16) * ((15238 * j) // 43) + 29
    m = (24 * l) // 709
    return m, l - (709 * m) // 24


def is_ramadan(d):
    return hijri(d)[0] == 9


def due_on(it, d):
    """The same rule as dueOn() in life.js."""
    if it.get("kind") == "event": return it.get("date") == d.isoformat()
    if it.get("kind") != "routine": return False      # a book, a measure or an aim is never due
    rest, isday = it.get("rest"), lambda x: isinstance(x, str) and re.fullmatch(r"\d{4}-\d\d-\d\d", x)
    if isinstance(rest, list) and any(isinstance(p, list) and len(p) == 2 and isday(p[0]) and isday(p[1]) and p[0] <= d.isoformat() < p[1] for p in rest):
        return False      # resting, from the first day off to the day before it counts again
    m, day = hijri(d)
    if it.get("fast") and ((m, day) == (10, 1) or (m == 12 and 10 <= day <= 13)): return False
    return (d.weekday() + 1) % 7 in (it.get("days") or []) or day in (it.get("hd") or []) or m in (it.get("hm") or [])


def prayer_times(d, lat, lng, tz=3, ramadan=None):
    sin, cos = lambda a: math.sin(math.radians(a)), lambda a: math.cos(math.radians(a))
    jd = d.toordinal() + 1721424.5 - lng / 360

    def sun(t):
        D = jd + t - 2451545
        g, q = (357.529 + .98560028 * D) % 360, (280.459 + .98564736 * D) % 360
        L = (q + 1.915 * sin(g) + .02 * sin(2 * g)) % 360
        e = 23.439 - .00000036 * D
        ra = math.degrees(math.atan2(cos(e) * sin(L), cos(L))) / 15
        eq = q / 15 - ra % 24
        eq += 24 if eq < -12 else -24 if eq > 12 else 0
        return math.degrees(math.asin(sin(e) * sin(L))), eq

    def at(angle, t, before=False):
        dec, eq = sun(t)
        x = (-sin(angle) - sin(dec) * sin(lat)) / (cos(dec) * cos(lat))
        return 12 - eq + (-1 if before else 1) * math.degrees(math.acos(x)) / 15

    mm = lambda h: math.floor((h + tz - lng / 15) * 60 + .5)
    asr = -math.degrees(math.atan(1 / (1 + math.tan(math.radians(abs(lat - sun(15 / 24)[0]))))))
    o = {"fajr": mm(at(18.5, 5 / 24, True)), "sunrise": mm(at(.833, 6 / 24, True)), "dhuhr": mm(12 - sun(.5)[1]),
         "asr": mm(at(asr, 15 / 24)), "maghrib": mm(at(.833, 18 / 24))}
    o["isha"] = o["maghrib"] + (120 if (is_ramadan(d) if ramadan is None else ramadan) else 90)
    return o


def spec_min(spec, pt):
    s = str(spec or "").strip().lower()
    m = re.fullmatch(r"(\d{1,2}):(\d{2})", s)
    if m: return int(m[1]) * 60 + int(m[2]) if int(m[1]) < 24 and int(m[2]) < 60 else None
    m = re.fullmatch(r"([a-z]+)\s*([+-]\s*\d+)?", s)
    if m and pt and m[1] in pt: return pt[m[1]] + int((m[2] or "0").replace(" ", ""))
    return None


def plan(path, day, tz=3):
    """Every reminder that rings on this day, in order: [(minute, key, name, text)]."""
    items, conf, done = load(path)
    def times(d):
        try: return prayer_times(d, float(conf["lat"]), float(conf["lng"]), tz)
        except (KeyError, TypeError, ValueError, OverflowError): return {}
    pt, out, nxt = times(day), [], day + datetime.timedelta(days=1)
    pt2 = times(nxt)
    for it in items.values():
        try:
            if not it.get("remind"): continue
            for a in [x.strip().lower() for x in re.split("[,\u060c]", str(it.get("al") or "")) if x.strip()] or ["start"]:
                eve = re.match(r"eve\s+", a)
                on = nxt if eve else day
                if not eve and due_on(it, nxt) and (it["id"], nxt.isoformat()) not in done:
                    # "60 minutes before" something that starts before 01:00 falls before midnight: it rings on the evening before
                    start2 = spec_min(it.get("start"), pt2); ref2 = dict(pt2)
                    if start2 is not None: ref2["start"] = start2
                    m2 = spec_min(a, ref2)
                    if m2 is not None and -1440 < m2 < 0:
                        h2 = "" if start2 is None else "%02d:%02d" % (start2 // 60 % 24, start2 % 60)
                        out.append((m2 + 1440, "%s#%s#%s" % (it["id"], nxt.isoformat(), a), str(it.get("n") or "Planner"), ("Tomorrow " + h2).strip()))
                if not due_on(it, on) or (it["id"], on.isoformat()) in done: continue
                start = spec_min(it.get("start"), pt2 if eve else pt)
                ref = dict(pt)
                if start is not None: ref["start"] = start
                m = spec_min(a[eve.end():] if eve else a, ref)
                hhmm = "" if start is None else "%02d:%02d" % (start // 60 % 24, start % 60)
                if m is not None and 0 <= m < 1440:
                    out.append((m, "%s#%s#%s" % (it["id"], on.isoformat(), a), str(it.get("n") or "Planner"), ("Tomorrow " + hhmm).strip() if eve else hhmm or "Today"))
        except (TypeError, ValueError, KeyError, AttributeError, OverflowError): continue       # one bad line does not stop the others
    return sorted(out)


def carried(path, at, pc=None):
    """Reminders of the evening before that were never sent because the run came after midnight: [(key, name, text)].
    Only a thing that has not started yet; the key is the one the evening plan gave it, so it is sent once and not twice.
    pc is the last time the PC was heard from: what fell before that, the PC rang itself."""
    day, tz, now = at.date(), at.utcoffset().total_seconds() / 3600, at.hour * 60 + at.minute
    items, conf, done = load(path)
    try: pt = prayer_times(day, float(conf["lat"]), float(conf["lng"]), tz)
    except (KeyError, TypeError, ValueError, OverflowError): pt = {}
    out = []
    for it in items.values():
        try:
            if not it.get("remind") or not due_on(it, day) or (it["id"], day.isoformat()) in done: continue
            start = spec_min(it.get("start"), pt)
            if start is None or not now < start: continue
            for a in [x.strip().lower() for x in re.split("[,\u060c]", str(it.get("al") or "")) if x.strip()] or ["start"]:
                if re.match(r"eve\s+", a): continue
                ref = dict(pt); ref["start"] = start
                m = spec_min(a, ref)
                if m is not None and -1440 < m < 0:
                    if pc is not None and pc >= at.replace(hour=0, minute=0, second=0, microsecond=0) + datetime.timedelta(minutes=m): continue
                    out.append(("%s#%s#%s" % (it["id"], day.isoformat(), a), str(it.get("n") or "Planner"), ("Tomorrow " + "%02d:%02d" % (start // 60 % 24, start % 60)).strip()))
        except (TypeError, ValueError, KeyError, AttributeError, OverflowError): continue
    return out


def due(path, at, sent, pc=None):
    """[(key, name, text)] to send now. sent holds the keys already sent; at is an aware local datetime; pc as in carried()."""
    now = at.hour * 60 + at.minute
    out = [(k, n, t) for m, k, n, t in plan(path, at.date(), at.utcoffset().total_seconds() / 3600) if k not in sent and -LATE <= m - now <= AHEAD]
    have = set(k for k, n, t in out)
    return out + [(k, n, t.replace("Tomorrow", "Today")) for k, n, t in carried(path, at, pc) if k not in sent and k not in have]


def ring(data, key, name, text):
    """Send one reminder to his devices, marked urgent so that a sleeping phone gets it at once. True if one took it."""
    spec = importlib.util.spec_from_file_location("planner_push", os.path.join(data, "scripts", "push.py"))
    push = importlib.util.module_from_spec(spec); spec.loader.exec_module(push)
    vapid, public = push.load_vapid()
    took = False
    for d in push.devices():
        if not str(d.get("endpoint")).startswith("https://"): continue
        page = "desktop.html" if d.get("device") == "desktop" else "index.html"
        # one tag for each reminder: a second reminder of the same item must not replace the first
        msg = {"title": name.replace("\0", " ")[:120], "body": text, "tag": "life-" + re.sub(r"[^A-Za-z0-9#:+_-]", "_", key)[:120], "url": push.APP + page + "#star"}
        try:
            body = push.encrypt(json.dumps(msg).encode(), d["keys"]["p256dh"], d["keys"]["auth"])
            req = urllib.request.Request(d["endpoint"], data=body, method="POST", headers={
                "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", "TTL": "1800", "Urgency": "high",
                "Authorization": push.vapid_header(d["endpoint"], vapid, public)})
            with urllib.request.urlopen(req, timeout=20) as r: took = took or r.status < 300
        except Exception: continue                      # one device that fails does not stop the others
    return took
