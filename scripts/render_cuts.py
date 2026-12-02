#!/usr/bin/env python3
"""Check continuous cuts without a browser: for every scene marked cont: true, draw the previous scene's last
step (left) next to this scene's opening frame (right), so a carried element that jumps is easy to see.
Uses headless Google Chrome on a local file (set CHROME to another binary if needed).
usage: render_cuts.py talk/index.html cuts.png"""
import os, re, subprocess, sys, json, tempfile
page, out = sys.argv[1], sys.argv[2]
src = open(page, encoding="utf-8").read()
style = re.search(r"<style>(.*?)</style>", src, re.S).group(1)
story = re.search(r'<script>\s*"use strict";(.*?)/\* ---------- the player ---------- \*/', src, re.S).group(1)
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
n = sum(1 for _ in re.finditer(r"cont: true, id:", src))
html = f"""<!doctype html><html><head><meta charset="utf-8"><style>{style}
body{{margin:0;background:var(--bg);width:1000px}} .grid{{display:grid;grid-template-columns:500px 500px}}
.fr{{width:500px;height:281px;border:1px solid var(--line);box-sizing:border-box;background:var(--paper);position:relative}}
.fr svg{{width:100%;height:100%}} .lab{{position:absolute;left:6px;top:4px;font:11px monospace;color:var(--ink-3)}}
.anim,.mv{{transition:none !important}} *{{animation:none !important}}
</style></head><body class="instant"><div class="grid" id="g"></div>
<script>"use strict";{story}
(() => {{
function frame(sc, k, open, label) {{
  const fr = document.createElement("div"); fr.className = "fr stage";
  const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 1200 675"); svg.setAttribute("class", "active");
  svg.innerHTML = `<g>${{sc.svg()}}</g>`;
  svg.querySelectorAll("[data-s],[data-x],[data-m]").forEach(el => {{
    const d = el.dataset;
    if (d.s != null || d.x != null) {{ el.classList.add("anim");
      const on = open ? (d.s == null && (d.x == null || +d.x > 0)) : ((d.s == null || +d.s <= k) && (d.x == null || k < +d.x));
      if (on) el.classList.add("on"); }}
    if (!open && d.m != null && k >= +d.m) el.classList.add("moved");
    if (d.count != null) el.textContent = d.fmt.replace("{{}}", Number(d.count).toLocaleString("en-US", {{ minimumFractionDigits: +(d.dec || 0), maximumFractionDigits: +(d.dec || 0) }}));
  }});
  fr.appendChild(svg); const lab = document.createElement("div"); lab.className = "lab"; lab.textContent = label; fr.appendChild(lab);
  document.getElementById("g").appendChild(fr);
}}
SCENES.forEach((sc, i) => {{ if (sc.cont) {{ const p = SCENES[i - 1]; frame(p, p.steps.length - 1, false, p.id + " · end"); frame(sc, 0, true, sc.id + " · open"); }} }});
}})();
</script></body></html>"""
f = out[:-4] + ".html"; open(f, "w", encoding="utf-8").write(html)
prof = tempfile.mkdtemp(prefix="animated-talk-chrome-")  # one profile per run: parallel runs must not share it
import atexit, shutil
atexit.register(shutil.rmtree, prof, True)
subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={prof}", f"--screenshot={out}",
                f"--window-size=1000,{n * 281}", "--virtual-time-budget=4000", "file://" + os.path.abspath(f)], capture_output=True)
if not os.path.isfile(out) or os.path.getmtime(out) < os.path.getmtime(f):
    sys.exit(f"Chrome wrote no picture to {out}")
print(n, "transitions")
