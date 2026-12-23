#!/usr/bin/env python3
"""The planner's jobs that do not need the PC, run in the cloud every ten minutes.

    python3 cloud/run.py --data DIR [--dry]

DIR is a checkout of the private data repository. This file is public, so it
holds no data and prints none: every script it runs has its output swallowed,
and the log shows only one short status line per job. The jobs:

  harvest   file the boxes he ticked in open briefs (scripts/brief.py harvest)
  brief     the morning message once a day from 06:37 Riyadh, the weekly one
            on Saturday from 07:37, unless one was already sent that day
  cloudlink file his answers on the cloud projects' cards into their ops/DIRECTIONS.md
            (scripts/cloud_link.py in the data repository; needs the CLOUD_LINK_TOKEN secret, handed to that one script)
  watch     when the PC's data is more than 33 minutes old, one notification
            per outage, never between 23:00 and 07:00 (it waits for 07:00)
  life      his own reminders (prayers, routines) from data/life.jsonl (cloud/life.py), only while the PC is quiet:
            when it is on, cloud/alarm.py there rings them at their minute

State is kept in data/cloud.jsonl in the data repository, append-only.
"""
import argparse, datetime, json, os, subprocess, sys, tempfile, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import life

TZ = datetime.timezone(datetime.timedelta(hours=3))   # Asia/Riyadh
STALE_MIN = 33
QUIET = (23, 7)                                        # no watch alerts from 23:00 to 07:00
REPO = os.environ.get("PLANNER_REPO", "richardh79/Planner")


def now():
    return datetime.datetime.now(TZ)


LIFE_SECONDS = 40                     # the fixed length of the reminder step


def say(job, msg):
    print("%-8s %s" % (job, msg), flush=True)


def run(args, cwd, env=None):
    """Run a data-repo script. Its output never reaches the log."""
    e = dict(os.environ); e.update(env or {})
    p = subprocess.run(args, cwd=cwd, env=e, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    return p.returncode, p.stdout


def api(method, path, body=None):
    req = urllib.request.Request("https://api.github.com/repos/%s%s" % (REPO, path), method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + os.environ["GH_TOKEN"],
                                          "Accept": "application/vnd.github+json", "User-Agent": "planner-cloud"})
    with urllib.request.urlopen(req, timeout=30) as r:
        t = r.read().decode()
        return json.loads(t) if t else None


def read_json(p, d=None):
    try:
        with open(p, encoding="utf-8") as f: return json.load(f)
    except Exception: return d


def state(data):
    out = []
    try:
        with open(os.path.join(data, "data", "cloud.jsonl"), encoding="utf-8") as f:
            for ln in f:
                ln = ln.strip()
                if ln:
                    try: out.append(json.loads(ln))
                    except Exception: pass
    except FileNotFoundError:
        pass
    return out


def note(data, line, dry):
    if dry: return
    with open(os.path.join(data, "data", "cloud.jsonl"), "a", encoding="utf-8") as f:
        f.write(json.dumps(line, ensure_ascii=False) + "\n")


def pc_time(data):
    """The newest time the PC wrote, as an aware datetime. PC times are Riyadh local with no zone."""
    port = read_json(os.path.join(data, "desktop", "portfolio.json"), {}) or {}
    brief = read_json(os.path.join(data, "desktop", "brief.json"), {}) or {}
    best = None
    for s in (port.get("at"), brief.get("at"), brief.get("beat")):
        if not s: continue
        try:
            t = datetime.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        except ValueError:
            continue
        if t.tzinfo is None: t = t.replace(tzinfo=TZ)
        if best is None or t > best: best = t
    return best


def stale_minutes(pc, at):
    if pc is None: return None
    m = int((at - pc).total_seconds() // 60)
    return m if m > STALE_MIN else None


def quiet(at):
    return at.hour >= QUIET[0] or at.hour < QUIET[1]


def watch_decision(log, mins, at):
    """Pure: what the watch should do. Returns 'alert', 'up', 'wait' or None."""
    last = next((l for l in reversed(log) if l.get("kind") in ("pc-down", "pc-up")), None)
    down = last is not None and last.get("kind") == "pc-down"
    if mins is None:
        return "up" if down else None
    if down: return None
    return "wait" if quiet(at) else "alert"


def brief_due(which, at, sent_today):
    if sent_today: return False
    if which == "today": return (at.hour, at.minute) >= (6, 37)
    return at.weekday() == 5 and (at.hour, at.minute) >= (7, 37)     # Saturday


def sent_today(which, at):
    """True if a brief of this kind was already opened today (Riyadh), by the cloud or by an old workflow."""
    start = at.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(datetime.timezone.utc)
    iss = api("GET", "/issues?labels=brief&state=all&per_page=20&since=" + start.strftime("%Y-%m-%dT%H:%M:%SZ")) or []
    for i in iss:
        made = datetime.datetime.fromisoformat(i["created_at"].replace("Z", "+00:00"))
        if made >= start and ("<!-- brief:%s -->" % which) in (i.get("body") or ""):
            return True
    return False


def send_brief(data, which, dry):
    with tempfile.NamedTemporaryFile("r", suffix=".out", delete=False) as tf:
        outp = tf.name
    code, _ = run([sys.executable, "scripts/brief.py", which], data, {"GITHUB_OUTPUT": outp, "GITHUB_REPOSITORY": REPO})
    txt = open(outp, encoding="utf-8").read()
    os.unlink(outp)
    if code or "title=" not in txt:
        return "nothing to say"
    title = txt.split("title=", 1)[1].split("\n", 1)[0]
    body = txt.split("body<<PLANNER_EOF\n", 1)[1].split("\nPLANNER_EOF", 1)[0] if "body<<PLANNER_EOF" in txt else ""
    if not body:
        return "nothing to say"
    if dry:
        return "would send"
    for i in api("GET", "/issues?labels=brief&state=open&per_page=50") or []:
        if ("<!-- brief:%s -->" % which) in (i.get("body") or ""):
            api("POST", "/issues/%d/comments" % i["number"], {"body": "Superseded by the next brief."})
            api("PATCH", "/issues/%d" % i["number"], {"state": "closed", "state_reason": "not_planned"})
    api("POST", "/issues", {"title": title, "body": body + "\n\n@richardh79\n", "labels": ["brief"]})
    first = next((l for l in body.splitlines() if l.startswith("- ")), "")
    for cut in ("<!--",):
        if cut in first: first = first.split(cut)[0]
    first = first.replace("- [ ] ", "").replace("- [x] ", "").replace("**", "").lstrip("- ").strip()[:200]
    run([sys.executable, "scripts/push.py", "--title", title, "--body", first, "--tag", "brief-" + which,
         "--view", "map" if which == "week" else "now"], data)
    return "sent"


def commit(data, msg, dry):
    if dry: return "dry"
    code, out = run(["git", "status", "--porcelain", "data/"], data)
    if not out.strip() and run(["git", "rev-list", "--count", "origin/main..HEAD"], data)[1].strip() in ("", "0"): return "nothing to commit"
    run(["git", "config", "user.name", "planner-cloud"], data)
    run(["git", "config", "user.email", "planner-cloud@users.noreply.github.com"], data)
    run(["git", "add", "data/"], data)
    run(["git", "commit", "-q", "-m", msg], data)
    for i in range(5):
        if run(["git", "pull", "-q", "--rebase", "origin", "main"], data)[0] == 0 and \
           run(["git", "push", "-q", "origin", "HEAD:main"], data)[0] == 0:
            return "pushed"
        time.sleep(3 * (i + 1))
    return "push failed"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    data, at, done = a.data, now(), []
    link_token = os.environ.pop("CLOUD_LINK_TOKEN", "")    # taken out of the environment at once: no other script sees it

    try:
        code, _ = (0, "") if a.dry else run([sys.executable, "scripts/brief.py", "harvest"], data,
                                            {"GITHUB_REPOSITORY": REPO, "ISSUE_NUMBER": ""})
        say("harvest", "ok" if code == 0 else "failed")
    except Exception as e:
        say("harvest", "failed: %s" % type(e).__name__)

    t0, word = time.monotonic(), "ok"
    try:                                              # first, because these are tied to a time
        sent = {l.get("key") for l in state(data)[-200:] if l.get("kind") == "life"}
        n = 0
        heard = pc_time(data)
        pc_off = stale_minutes(heard, at) is not None
        for key, name, text in life.due(os.path.join(data, "data", "life.jsonl"), at, sent, heard) if pc_off else []:
            try: ok = a.dry or life.ring(data, key, name, text)
            except Exception: ok = False                 # not said in the log: it would show that something was due
            if ok:
                n += 1
                note(data, {"kind": "life", "key": key, "at": at.isoformat(timespec="seconds")}, a.dry)
        if n: commit(data, "Cloud: reminders sent", a.dry)       # saved at once, so the next run does not repeat them
    except Exception as e:
        word = "failed: %s" % type(e).__name__
    # The log is public and every line carries its time. This step says nothing about what it sent, and takes the same
    # time whether or not it sent anything, so the log does not show when his routines fall.
    if not a.dry: time.sleep(max(0, LIFE_SECONDS - (time.monotonic() - t0)))
    say("life", word)

    for which in ("today", "week"):
        try:
            if brief_due(which, at, False) and not sent_today(which, at):
                r = send_brief(data, which, a.dry)
                say("brief", "%s: %s" % (which, r))
                if r == "sent": note(data, {"kind": "brief", "which": which, "at": at.isoformat(timespec="seconds")}, a.dry)
            else:
                say("brief", "%s: not due" % which)
        except Exception as e:
            say("brief", "%s failed: %s" % (which, type(e).__name__))

    try:                                              # his answers on the cloud projects' cards -> their ops/DIRECTIONS.md
        if link_token and os.path.exists(os.path.join(data, "scripts", "cloud_link.py")):
            code, _ = run([sys.executable, "scripts/cloud_link.py", "--cloud", "--data", "."] + (["--dry"] if a.dry else []),
                          data, {"CLOUD_LINK_TOKEN": link_token})      # the token goes to this one script only
            say("cloudlink", "ok" if code == 0 else "failed")
        else:
            say("cloudlink", "no token or script yet")
    except Exception as e:
        say("cloudlink", "failed: %s" % type(e).__name__)

    try:
        pc = pc_time(data)
        mins = stale_minutes(pc, at)
        d = watch_decision(state(data), mins, at)
        if d == "alert":
            h = mins // 60
            ago = ("%d دقيقة" % mins) if mins < 120 else ("%d ساعة" % h if h < 48 else "%d يوم" % (h // 24))
            if not a.dry:
                run([sys.executable, "scripts/push.py", "--title", "الكمبيوتر متوقف",
                     "--body", "آخر تحديث منه قبل %s. المخطط شغال، وموافقاتك تنتظر في جيت هاب لين يرجع." % ago,
                     "--tag", "pc-down", "--view", "today"], data)
            note(data, {"kind": "pc-down", "at": at.isoformat(timespec="seconds"),
                        "last": pc.isoformat(timespec="seconds") if pc else None}, a.dry)
        elif d == "up":
            note(data, {"kind": "pc-up", "at": at.isoformat(timespec="seconds")}, a.dry)
        say("watch", {"alert": "PC quiet, told him", "up": "PC back", "wait": "PC quiet, quiet hours", None: "ok"}[d])
    except Exception as e:
        say("watch", "failed: %s" % type(e).__name__)

    say("commit", "failed" if commit(data, "Cloud: briefs filed and PC watch", a.dry) == "push failed" else "ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
