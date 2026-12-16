#!/usr/bin/env python3
"""Review an animated talk in the browser: mark what is wrong, and see what changed.

Serves a talk folder on 127.0.0.1 and adds a review layer to every page it
serves. The talk's own files are never changed. Standard library only.

  python3 review.py episodes/dpo-reward              # open the talk in review mode
  python3 review.py episodes/dpo-reward --diff HEAD~3 # ... and show what changed since HEAD~3
  python3 review.py --notes                           # print the notes taken in this repository

In the page:
  R            review mode on/off. Drag a box on the stage to pick what is under it
               (stage text and the subtitle line); select text anywhere else (title,
               article) to pick it. A box says where it is (page, scene, step, source
               lines) and takes a marker (AI flavor, unclear, ...) and a comment.
               "To chat" copies the note to the clipboard, ready to paste to Claude.
  D            the drawer: all notes, and the changes since a git revision (the
               narration word by word, text added to or gone from the stage, and the
               old version side by side, kept on the same step).

Notes are kept in <repo>/.review/notes.json and notes.md, which git ignores
(the folder is added to .git/info/exclude).
"""
import argparse, json, os, re, socket, subprocess, sys, threading, time, uuid, webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs, unquote, quote

HERE = os.path.dirname(os.path.abspath(__file__))
JS = os.path.join(HERE, "review.js")
MARKERS = ["AI 味", "不清楚", "有错", "字太多", "排版", "节奏"]

ROOT = None       # what is served: the git top level, or the folder given
GIT = None        # git top level, or None
LOCK = threading.Lock()


def git(*args, check=True, binary=False):
    r = subprocess.run(["git", "-C", GIT, *args], capture_output=True)
    if check and r.returncode:
        raise RuntimeError(r.stderr.decode(errors="replace").strip())
    return r.stdout if binary else r.stdout.decode(errors="replace")


# ------------------------------------------------------------------ scenes

SCENE_RE = re.compile(
    r'id:\s*"([^"]+)",\s*act:\s*(\d+),\s*title:\s*("(?:[^"\\]|\\.)*")[^\n]*\n\s*steps:\s*(\[.*?\]),\n\s*svg\(\)', re.S)


def scenes_of(src):
    out = []
    for m in SCENE_RE.finditer(src):
        try:
            steps = json.loads(m.group(4))
            title = json.loads(m.group(3))
        except ValueError:
            continue
        out.append({"id": m.group(1), "act": int(m.group(2)), "title": title, "steps": steps,
                    "line": src.count("\n", 0, m.start()) + 1})
    return out


def read_rev(rev, rel_from_git):
    return git("show", f"{rev}:{rel_from_git}", binary=True)


def rel_git(rel_root):
    """A path relative to ROOT, made relative to the git top level."""
    return os.path.relpath(os.path.join(ROOT, rel_root), GIT)


# ------------------------------------------------------------------ notes

def notes_dir():
    return os.path.join(GIT or ROOT, ".review")


def load_notes():
    p = os.path.join(notes_dir(), "notes.json")
    try:
        with open(p) as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return []


def save_notes(notes):
    d = notes_dir()
    os.makedirs(d, exist_ok=True)
    exclude_review()
    tmp = os.path.join(d, "notes.json.tmp")
    with open(tmp, "w") as fh:
        json.dump(notes, fh, ensure_ascii=False, indent=1)
    os.replace(tmp, os.path.join(d, "notes.json"))
    with open(os.path.join(d, "notes.md"), "w") as fh:
        fh.write(notes_md(notes))


def exclude_review():
    if not GIT:
        return
    try:
        p = git("rev-parse", "--git-path", "info/exclude").strip()
        p = p if os.path.isabs(p) else os.path.join(GIT, p)
        lines = open(p).read().splitlines() if os.path.exists(p) else []
        if "/.review/" not in lines:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, "a") as fh:
                fh.write("/.review/\n")
    except (OSError, RuntimeError):
        pass


def note_text(n):
    """One note as text for the chat."""
    L = []
    where = f"{n.get('page','')}"
    if n.get("scene"):
        where += f"#{n['scene']} — 第 {n.get('sceneNo','?')}/{n.get('sceneCount','?')} 场「{n.get('sceneTitle','')}」，第 {n.get('step',0)+1}/{n.get('stepCount','?')} 步"
    L.append(f"【审阅】{where}")
    kind = {"stage": "画面", "narration": "旁白/字幕", "title": "标题", "article": "文章"}.get(n.get("kind"), n.get("kind", ""))
    if n.get("markers"):
        L.append("标记：" + "、".join(n["markers"]))
    if n.get("texts"):
        sel = "、".join(f"“{t}”" for t in n["texts"])
        box = n.get("box")
        if box:
            sel += f"  · 区域 x {box[0]:.0f}–{box[2]:.0f}, y {box[1]:.0f}–{box[3]:.0f}"
        L.append(f"选中（{kind}）：{sel}")
    elif n.get("box"):
        b = n["box"]
        L.append(f"选中（{kind}）：区域 x {b[0]:.0f}–{b[2]:.0f}, y {b[1]:.0f}–{b[3]:.0f}（没有文字）")
    if n.get("section"):
        L.append(f"文章小节：{n['section']}")
    if n.get("src"):
        L.append("源码：" + ", ".join(f"{s['file']}:{s['line']}" for s in n["src"]))
    if n.get("narration") and n.get("kind") != "article":
        L.append(f"这一步的旁白：{n['narration']}")
    if n.get("comment"):
        L.append(f"我的话：{n['comment']}")
    return "\n".join(L)


def notes_md(notes):
    open_ = [n for n in notes if not n.get("done")]
    done = [n for n in notes if n.get("done")]
    out = [f"# Review notes ({len(open_)} open, {len(done)} done)\n"]
    for n in open_ + done:
        out.append(("~~done~~ " if n.get("done") else "") + f"<!-- {n['id']} · {n.get('created','')} -->")
        out.append(note_text(n))
        out.append("")
    return "\n".join(out)


def talk_paths(page):
    """Where a talk's sources live: its own folder, and folders of the same name elsewhere
    (infra201 keeps episodes/<slug>/ and sources/<slug>/). The whole repository when the
    talk is the repository."""
    d = os.path.dirname(os.path.join(ROOT, page))
    if os.path.basename(d) == "zh":
        d = os.path.dirname(d)
    rel = os.path.relpath(d, GIT)
    if rel == ".":
        return ["."]
    return [rel + "/", ":(glob)**/%s/**" % os.path.basename(d)]


def locate(page, texts, scene_id):
    """Where each picked string is written: the page first, then anywhere in the repository."""
    hits = []
    page_abs = os.path.join(ROOT, page)
    try:
        src = open(page_abs, errors="replace").read().split("\n")
    except OSError:
        src = []
    # the scene's block in the page, to prefer hits inside it
    lo, hi = 0, len(src)
    if scene_id:
        for i, l in enumerate(src):
            if re.search(r'id:\s*"%s"' % re.escape(scene_id), l):
                lo = i
                for j in range(i + 1, len(src)):
                    if re.search(r'^\s*(?:cont: true, )?id:\s*"', src[j]) or src[j].startswith("scene({"):
                        hi = j + 1
                        break
                break
    for t in texts:
        t = t.strip()
        if len(t) < 2:
            continue
        needles = [t, json.dumps(t, ensure_ascii=False)[1:-1]]
        found = False
        for i in list(range(lo, hi)) + list(range(0, lo)) + list(range(hi, len(src))):
            if any(nd in src[i] for nd in needles):
                hits.append({"file": page, "line": i + 1, "text": t})
                found = True
                break
        if GIT:
            try:
                r = git("grep", "-n", "-I", "-F", "--untracked", "-e", t, "--", *talk_paths(page), ":!*.html", check=False)
            except RuntimeError:
                r = ""
            for l in r.splitlines()[:4]:
                f, ln, _ = (l.split(":", 2) + ["", ""])[:3]
                f = os.path.relpath(os.path.join(GIT, f), ROOT)
                if not f.startswith(".review"):
                    hits.append({"file": f, "line": int(ln) if ln.isdigit() else 0, "text": t})
    seen, out = set(), []
    for h in hits:
        k = (h["file"], h["line"])
        if k not in seen:
            seen.add(k)
            out.append(h)
    return out[:8]


def pbcopy(text):
    try:
        subprocess.run(["pbcopy"], input=text.encode("utf-8"), check=True,
                       env={**os.environ, "LANG": "en_US.UTF-8", "LC_ALL": "en_US.UTF-8"})
        return True
    except (OSError, subprocess.CalledProcessError):
        return False


# ------------------------------------------------------------------ server

INJECT = '<script src="/__review__/review.js?t=%d" defer></script>' % int(time.time())
MUTE = ('<script>/* review: the old version stays silent */'
        'HTMLMediaElement.prototype.play=function(){return Promise.resolve()};'
        'window.AudioContext=window.webkitAudioContext=undefined;</script>')


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, fmt, *args):
        # send_error also logs here, with an HTTPStatus first ("code %d, message %s"): the request line
        # below reports the same failure, so skip it
        if fmt.startswith("code "):
            return
        a = [str(x) for x in args]
        if not a or "__review__" in a[0] or "/favicon.ico" in a[0] or ".m4a " in a[0]:
            return
        if len(a) > 1 and a[1].startswith(("4", "5")):
            sys.stderr.write("  %s %s\n" % (a[1], a[0]))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send(self, body, ctype="application/json; charset=utf-8", code=200):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False)
        if isinstance(body, str):
            body = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    # ---------------------------------------------------------- GET
    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        p = unquote(u.path)
        try:
            if p == "/__review__/review.js":
                return self.send(open(JS, "rb").read(), "text/javascript; charset=utf-8")
            if p == "/__review__/config":
                return self.send({"markers": MARKERS, "diff": ARGS.diff or "", "git": bool(GIT)})
            if p == "/__review__/notes":
                return self.send(load_notes())
            if p == "/__review__/scenes":
                return self.scenes(q)
            if p.startswith("/__rev__/"):
                return self.rev(p)
            if p.endswith("/") or p.endswith(".html"):
                f = os.path.join(ROOT, p.lstrip("/"))
                if os.path.isdir(f):
                    f = os.path.join(f, "index.html")
                if os.path.isfile(f):
                    html = open(f, "rb").read().decode("utf-8", errors="replace")
                    i = html.lower().rfind("</body>")
                    html = html[:i] + INJECT + html[i:] if i >= 0 else html + INJECT
                    return self.send(html, "text/html; charset=utf-8")
        except Exception as e:  # report to the page rather than dropping the connection
            return self.send({"error": str(e)}, code=500)
        return super().do_GET()

    def scenes(self, q):
        page = q.get("page", "").lstrip("/")
        if page.endswith("/") or not page:
            page += "index.html"
        cur = scenes_of(open(os.path.join(ROOT, page), errors="replace").read())
        old, err = None, ""
        if q.get("rev"):
            if not GIT:
                err = "not a git repository"
            else:
                try:
                    old = scenes_of(read_rev(q["rev"], rel_git(page)).decode("utf-8", errors="replace"))
                except RuntimeError as e:
                    err = str(e)
        return self.send({"page": page, "cur": cur, "old": old, "error": err})

    def rev(self, p):
        # /__rev__/<quoted rev>/<path>
        _, _, rest = p.partition("/__rev__/")
        rev, _, rel = rest.partition("/")
        rev = unquote(rev)
        if rel.endswith("/") or rel == "":
            rel += "index.html"
        data = None
        if GIT:
            try:
                data = read_rev(rev, rel_git(rel))
            except RuntimeError:
                data = None
        if data is None:  # not in that revision (voice clips, for instance): the working tree
            f = os.path.join(ROOT, rel)
            if not os.path.isfile(f):
                return self.send("not found", "text/plain", 404)
            data = open(f, "rb").read()
        ctype = self.guess_type(rel)
        if rel.endswith(".html"):
            html = data.decode("utf-8", errors="replace")
            i = html.lower().find("<head>")
            html = html[:i + 6] + MUTE + html[i + 6:] if i >= 0 else MUTE + html
            return self.send(html, "text/html; charset=utf-8")
        return self.send(data, ctype)

    # ---------------------------------------------------------- POST / DELETE
    def do_POST(self):
        p = urlparse(self.path).path
        try:
            b = self.body()
            if p == "/__review__/notes":
                with LOCK:
                    notes = load_notes()
                    if not b.get("id"):
                        b["id"] = uuid.uuid4().hex[:8]
                        b["created"] = time.strftime("%Y-%m-%d %H:%M")
                        b["src"] = locate(b.get("page", ""), b.get("texts") or [], b.get("scene"))
                        notes.append(b)
                    else:
                        for i, n in enumerate(notes):
                            if n["id"] == b["id"]:
                                notes[i] = {**n, **b}
                                b = notes[i]
                    save_notes(notes)
                b["chat"] = note_text(b)
                return self.send(b)
            if p == "/__review__/clip":
                text = b.get("text")
                if text is None and b.get("ids") is not None:
                    ids = set(b["ids"])
                    text = "\n\n".join(note_text(n) for n in load_notes() if n["id"] in ids)
                return self.send({"ok": pbcopy(text or ""), "text": text or ""})
        except Exception as e:
            return self.send({"error": str(e)}, code=500)
        self.send({"error": "unknown"}, code=404)

    def do_DELETE(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if u.path == "/__review__/notes":
            with LOCK:
                save_notes([n for n in load_notes() if n["id"] != q.get("id")])
            return self.send({"ok": True})
        self.send({"error": "unknown"}, code=404)


def free_port(start):
    for port in range(start, start + 50):
        with socket.socket() as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    raise SystemExit("no free port")


def main():
    global ROOT, GIT, ARGS
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("talk", nargs="?", default=".", help="the talk folder or page (default: here)")
    ap.add_argument("--diff", nargs="?", const="HEAD", default="", help="compare with this git revision (default HEAD)")
    ap.add_argument("--port", type=int, default=8790)
    ap.add_argument("--no-open", action="store_true", help="don't open a browser")
    ap.add_argument("--notes", action="store_true", help="print the notes of this repository and exit")
    ARGS = ap.parse_args()

    target = os.path.abspath(os.path.expanduser(ARGS.talk))
    base = target if os.path.isdir(target) else os.path.dirname(target)
    r = subprocess.run(["git", "-C", base, "rev-parse", "--show-toplevel"], capture_output=True, text=True)
    GIT = r.stdout.strip() if r.returncode == 0 else None
    ROOT = GIT or base
    if ARGS.notes:
        print(notes_md(load_notes()))
        return
    rel = os.path.relpath(target, ROOT)
    rel = "" if rel == "." else rel
    if os.path.isdir(target):
        rel = (rel + "/") if rel else ""
    port = free_port(ARGS.port)
    url = f"http://127.0.0.1:{port}/{quote(rel)}?review=1" + (f"&diff={quote(ARGS.diff)}" if ARGS.diff else "")
    srv = ThreadingHTTPServer(("127.0.0.1", port), H)
    print(f"Reviewing {target}\n  {url}\n  notes: {os.path.join(notes_dir(), 'notes.md')}\n  R review mode · D drawer · Ctrl-C to stop", flush=True)
    if not ARGS.no_open:
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


ARGS = None
if __name__ == "__main__":
    main()
