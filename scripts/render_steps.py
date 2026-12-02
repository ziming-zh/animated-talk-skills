#!/usr/bin/env python3
"""Render every step of every scene to one PNG per scene (two steps per row), with headless Google Chrome on
a local file, to review layout without a browser pane. The grey band marks where the subtitles go.
usage: render_steps.py talk/index.html outdir [dark] [scene-id ...]   (set CHROME to another binary if needed)"""
import math, os, re, subprocess, sys, json, tempfile
page, out = sys.argv[1], sys.argv[2]
rest = sys.argv[3:]
dark = bool(rest) and rest[0] == "dark"
only = [a for a in rest if a != "dark"]
os.makedirs(out, exist_ok=True)
src = open(page, encoding="utf-8").read()
style = re.search(r"<style>(.*?)</style>", src, re.S).group(1)
head_links = "\n".join(re.findall(r'<link[^>]+fonts[^>]+>', src))
story = re.search(r'<script>\s*"use strict";(.*?)/\* ---------- the player ---------- \*/', src, re.S).group(1)
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
info = json.loads(subprocess.run(["osascript", "-l", "JavaScript", "-e", story + "\nJSON.stringify(SCENES.map(s => [s.id, s.steps.length]))"], capture_output=True, text=True).stdout)
prof = tempfile.mkdtemp(prefix="animated-talk-chrome-")  # one profile per run: parallel runs must not share it
import atexit, shutil
atexit.register(shutil.rmtree, prof, True)
for i, (sid, n) in enumerate(info):
    if only and sid not in only: continue
    html = f"""<!doctype html><html{' data-theme="dark"' if dark else ''}><head><meta charset="utf-8">{head_links}<style>{style}
body{{margin:0;background:var(--bg);width:1200px}} .grid{{display:grid;grid-template-columns:600px 600px}}
.fr{{width:600px;height:338px;border:1px solid var(--line);box-sizing:border-box;background:var(--paper);position:relative}}
.fr svg{{width:100%;height:100%}} .lab{{position:absolute;left:6px;top:4px;font:11px monospace;color:var(--ink-3)}}
.fr .sub{{position:absolute;left:0;right:0;top:280px;height:58px;background:rgba(0,0,0,.06)}}
.anim,.mv{{transition:none !important}} *{{animation:none !important}}
</style></head><body class="instant"><div class="grid" id="g"></div>
<script>"use strict";{story}
(() => {{
const sc = SCENES[{i}];
for (let k = 0; k < sc.steps.length; k++) {{
  const fr = document.createElement("div"); fr.className = "fr stage";
  const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 1200 675"); svg.setAttribute("class", "active");
  svg.innerHTML = `<g>${{sc.svg()}}</g>`;
  svg.querySelectorAll("[data-s],[data-x],[data-m]").forEach(el => {{
    const d = el.dataset;
    if (d.s != null || d.x != null) {{ el.classList.add("anim"); if ((d.s == null || +d.s <= k) && (d.x == null || k < +d.x)) el.classList.add("on"); }}
    if (d.m != null && k >= +d.m) el.classList.add("moved");
    if (d.count != null) el.textContent = d.fmt.replace("{{}}", Number(d.count).toLocaleString("en-US", {{ minimumFractionDigits: +(d.dec || 0), maximumFractionDigits: +(d.dec || 0) }}));
  }});
  fr.appendChild(svg);
  const lab = document.createElement("div"); lab.className = "lab"; lab.textContent = sc.id + " · step " + k; fr.appendChild(lab);
  const sub = document.createElement("div"); sub.className = "sub"; fr.appendChild(sub);
  document.getElementById("g").appendChild(fr);
}}
}})();
</script></body></html>"""
    f = os.path.join(out, f"s{i:02d}-{sid}.html")
    open(f, "w", encoding="utf-8").write(html)
    h = math.ceil(n / 2) * 338
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={prof}", f"--screenshot={f[:-5]}.png",
                    f"--window-size=1200,{h}", "--virtual-time-budget=4000", "file://" + os.path.abspath(f)], capture_output=True)
    png = f[:-5] + ".png"
    if not os.path.isfile(png) or os.path.getmtime(png) < os.path.getmtime(f):
        sys.exit(f"Chrome wrote no picture for scene {sid}")
print("rendered to", out)
