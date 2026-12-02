#!/usr/bin/env python3
"""Check a talk's scenes without a browser: run every scene's svg() under macOS JavaScriptCore.

  python3 check_scenes.py talk/index.html [talk/zh/index.html ...]

Reports, per page: a syntax or runtime error in the story code; scenes whose shape the build scripts
can't find (id, act, title, steps, svg in that order); steps that are empty; and SVG elements placed
below y = 560 (under the subtitles) or outside the 1200 x 675 stage. It cannot judge layout or
overlaps, and it checks an element moved with `m` at its position before the move: look at the scenes in a browser for that (scripts/stills.js).
"""
import json, os, re, subprocess, sys, tempfile

PROBE = r"""
const out = {scenes: [], errors: []};
for (const sc of SCENES) {
  const r = {id: sc.id, steps: sc.steps.length, empty: sc.steps.filter(t => !t || !t.trim()).length, low: [], outside: []};
  try {
    const svg = sc.svg();
    const nums = (re, s) => { const m = []; let x; while ((x = re.exec(s))) m.push(x); return m; };
    for (const m of nums(/<text[^>]*\sy="([-\d.]+)"[^>]*>([^<]*)/g, svg)) { const y = +m[1]; if (y > 560 && m[2].trim()) r.low.push(m[2].trim().slice(0, 40) + " @" + y); if (y < 0 || y > 675) r.outside.push(m[2].trim().slice(0, 40) + " @" + y); }
    for (const m of nums(/<rect[^>]*\sx="([-\d.]+)"[^>]*\sy="([-\d.]+)"[^>]*\swidth="([-\d.]+)"[^>]*\sheight="([-\d.]+)"/g, svg)) {
      const x = +m[1], y = +m[2], w = +m[3], h = +m[4];
      if (y + h > 560 && y < 675 && h < 600) r.low.push("rect " + x + "," + y + " h" + h);
      if (x < 0 || y < 0 || x + w > 1200 || y + h > 675) r.outside.push("rect " + x + "," + y + " " + w + "x" + h);
    }
  } catch (e) { out.errors.push(sc.id + ": " + e); }
  out.scenes.push(r);
}
JSON.stringify(out);
"""

def check(page):
    src = open(page, encoding="utf-8").read()
    m = re.search(r"<script>\s*\"use strict\";(.*?)/\* ---------- the player ---------- \*/", src, re.S)
    if not m:
        print(f"{page}: story script not found"); return 1
    code = m.group(1)
    shape = len(re.findall(r'id: "([^"]+)", act: \d+, title: [^\n]*\n  steps: (\[.*?\]),\n  svg\(\)', src, re.S))
    calls = len(re.findall(r"\bscene\(\{", code))
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
        f.write(code + "\n" + PROBE)
        js = f.name
    try:
        p = subprocess.run(["osascript", "-l", "JavaScript", js], capture_output=True, text=True)
    finally:
        os.unlink(js)
    bad = 0
    if p.returncode:
        print(f"{page}: JavaScript error: {p.stderr.strip()}"); return 1
    out = json.loads(p.stdout)
    if shape != calls:
        print(f"{page}: {calls} scene() calls but {shape} in the shape the build scripts read"); bad += 1
    for e in out["errors"]:
        print(f"{page}: svg() failed in {e}"); bad += 1
    for r in out["scenes"]:
        if r["empty"]:
            print(f"{page}: {r['id']}: {r['empty']} empty step(s)"); bad += 1
        for x in r["low"]:
            print(f"{page}: {r['id']}: below y=560 (under the subtitles): {x}"); bad += 1
        for x in r["outside"]:
            print(f"{page}: {r['id']}: outside the stage: {x}"); bad += 1
    print(f"{page}: {len(out['scenes'])} scenes, {sum(r['steps'] for r in out['scenes'])} steps, " + ("ok" if not bad else f"{bad} problem(s)"))
    return bad

if __name__ == "__main__":
    sys.exit(1 if sum(check(p) for p in sys.argv[1:]) else 0)
