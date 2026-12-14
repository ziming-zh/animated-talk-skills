/* Review layer for an animated talk, added by review.py. Never part of the published page.
   R: review mode (drag a box on the stage, or select text elsewhere) · D: drawer (notes, changes). */
(() => {
  if (window.__rvLoaded) return;
  window.__rvLoaded = true;

  const API = "/__review__/";
  let PAGE = decodeURIComponent(location.pathname.replace(/^\//, ""));
  if (PAGE === "" || PAGE.endsWith("/")) PAGE += "index.html";
  const PAGE_DIR = location.pathname.endsWith("/") ? location.pathname : location.pathname.replace(/[^/]*$/, "");
  const stage = document.getElementById("stage");
  /* the story declares SCENES with const: a global binding, but not a property of window */
  const SC_OF = win => { try { return win.eval("typeof SCENES === 'undefined' ? null : SCENES"); } catch (e) { return null; } };
  const ready = win => { const a = SC_OF(win); return !!(a && a.length && a[0].el); };
  const player = () => !!stage && ready(window);
  const qs = new URLSearchParams(location.search);

  const S = { on: false, drawer: false, tab: "notes", notes: [], markers: [], all: false,
              rev: qs.get("diff") || "", diff: null, oldWin: null, oldOn: false, posKey: "" };

  const json = (url, opt) => fetch(url, opt).then(r => r.json());
  const post = (path, body) => json(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => String(s || "").replace(/\s+/g, " ").trim();

  /* ------------------------------------------------------------ where the player is */
  function pos(win = window) {
    try {
      const SC = SC_OF(win);
      if (!SC || !SC.length || !SC[0].el) return null;
      const i = SC.findIndex(sc => sc.el.classList.contains("active"));
      if (i < 0) return null;
      const full = win.document.getElementById("narrFull");
      let k = full ? SC[i].steps.indexOf(full.textContent) : -1;
      if (k < 0) k = 0;
      return { i, k, sc: SC[i] };
    } catch (e) { return null; }
  }
  function key(win, k) { win.document.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true })); }
  async function goto(win, id, k) {
    const SC = SC_OF(win);
    if (!SC) return false;
    const i = SC.findIndex(sc => sc.id === id);
    if (i < 0) return false;
    let p = pos(win);
    if (!p || p.i !== i) {
      win.location.hash = i === 0 ? "" : id;
      for (let t = 0; t < 60 && (!(p = pos(win)) || p.i !== i); t++) await sleep(25);
      if (!p || p.i !== i) return false;
    }
    k = Math.min(k, SC[i].steps.length - 1);
    for (let n = 0; n < 120 && (p = pos(win)) && p.i === i && p.k !== k; n++) key(win, p.k < k ? "ArrowRight" : "ArrowLeft");
    return true;
  }

  /* ------------------------------------------------------------ styles in the page (the stage layer) */
  const css = document.createElement("style");
  css.textContent = `
  .rv-layer{position:absolute;inset:0;z-index:60;pointer-events:none}
  .rv-layer.on{pointer-events:auto;cursor:crosshair;outline:2px dashed #f5a623;outline-offset:-2px}
  .rv-sel{position:absolute;border:2px solid #f5a623;background:rgba(245,166,35,.12);pointer-events:none}
  .rv-pin{position:absolute;border:2px dashed #e5484d;background:rgba(229,72,77,.06);border-radius:4px;pointer-events:auto;cursor:pointer}
  .rv-pin b{position:absolute;top:-11px;left:-2px;font:600 11px/16px system-ui,sans-serif;background:#e5484d;color:#fff;padding:0 5px;border-radius:3px;white-space:nowrap}
  .rv-add{position:absolute;border:2px solid #30a46c;border-radius:3px;pointer-events:none;box-shadow:0 0 0 3px rgba(48,164,108,.18)}
  .rv-add b{position:absolute;bottom:-14px;right:-2px;font:600 10px/13px system-ui,sans-serif;background:#30a46c;color:#fff;padding:0 4px;border-radius:3px}
  button.rv-chg{box-shadow:0 0 0 2px #30a46c !important}
  button.rv-new{box-shadow:0 0 0 2px #0090ff !important}
  .rv-picked{background:rgba(245,166,35,.35)}`;
  document.head.appendChild(css);

  let layer = null;
  if (stage) {
    if (getComputedStyle(stage).position === "static") stage.style.position = "relative";
    layer = document.createElement("div");
    layer.className = "rv-layer";
    stage.appendChild(layer);
  }

  /* ------------------------------------------------------------ the UI (in a shadow root, safe from the page's CSS) */
  const host = document.createElement("div");
  host.id = "rv-host";
  document.body.appendChild(host);
  const root = host.attachShadow({ mode: "open" });
  ["keydown", "keyup", "keypress"].forEach(t => host.addEventListener(t, e => { if (e.key !== "Escape" || t !== "keydown") e.stopPropagation(); }));
  ["click", "pointerdown", "mouseup"].forEach(t => host.addEventListener(t, e => e.stopPropagation()));
  root.innerHTML = `<style>
  :host{all:initial}
  *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Inter",system-ui,sans-serif}
  .pill{position:fixed;right:16px;bottom:16px;z-index:2147483000;display:flex;gap:6px}
  .pill button,.btn{font-size:12.5px;border:1px solid #3a3d45;background:#1d1f24;color:#e8e8ea;border-radius:8px;padding:6px 10px;cursor:pointer}
  .pill button.on{background:#f5a623;color:#1d1f24;border-color:#f5a623;font-weight:600}
  .btn:hover,.pill button:hover{border-color:#777}
  .btn.pri{background:#f5a623;color:#1d1f24;border-color:#f5a623;font-weight:600}
  .btn.blue{background:#0090ff;border-color:#0090ff;color:#fff;font-weight:600}
  .btn.sm{font-size:11.5px;padding:3px 7px;border-radius:6px}
  kbd{font:11px ui-monospace,monospace;opacity:.7;margin-left:4px}
  .pop{position:fixed;z-index:2147483001;width:380px;background:#1d1f24;color:#e8e8ea;border:1px solid #3a3d45;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.45);padding:12px;display:none}
  .pop.show{display:block}
  .where{font-size:11.5px;color:#a0a3ab;line-height:1.45;margin-bottom:8px}
  .where code{font:11px ui-monospace,monospace;color:#c9cbd1}
  .picked{font-size:13px;line-height:1.5;background:#2a2d34;border-radius:8px;padding:7px 9px;margin-bottom:8px;max-height:110px;overflow:auto}
  .picked .k{font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:#f5a623;margin-right:6px}
  .chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
  .chip{font-size:12px;border:1px solid #4a4d55;background:transparent;color:#e8e8ea;border-radius:999px;padding:3px 10px;cursor:pointer}
  .chip.on{background:#e5484d;border-color:#e5484d;color:#fff}
  .chip.add{border-style:dashed;color:#a0a3ab}
  textarea{width:100%;min-height:62px;resize:vertical;background:#2a2d34;color:#e8e8ea;border:1px solid #3a3d45;border-radius:8px;padding:7px 9px;font-size:13px;line-height:1.45}
  textarea:focus,input:focus{outline:2px solid #f5a623;outline-offset:-1px}
  .row{display:flex;gap:6px;align-items:center;margin-top:8px}
  .row .sp{flex:1}
  .drawer{position:fixed;top:0;right:0;bottom:0;width:400px;z-index:2147482999;background:#16181c;color:#e8e8ea;border-left:1px solid #30333a;display:none;flex-direction:column;box-shadow:-8px 0 30px rgba(0,0,0,.3)}
  .drawer.show{display:flex}
  .tabs{display:flex;border-bottom:1px solid #30333a}
  .tabs button{flex:1;background:none;border:none;color:#a0a3ab;padding:11px 0;font-size:13px;cursor:pointer;border-bottom:2px solid transparent}
  .tabs button.on{color:#fff;border-bottom-color:#f5a623}
  .tabs .x{flex:0 0 40px}
  .body{flex:1;overflow:auto;padding:12px}
  .bar{display:flex;gap:6px;align-items:center;margin-bottom:10px;flex-wrap:wrap}
  .bar label{font-size:12px;color:#a0a3ab;display:flex;align-items:center;gap:4px}
  .note{border:1px solid #30333a;border-radius:10px;padding:9px 10px;margin-bottom:8px;cursor:pointer;background:#1d1f24}
  .note:hover{border-color:#555}
  .note.done{opacity:.45}
  .note .w{font-size:11px;color:#a0a3ab;margin-bottom:4px}
  .note .t{font-size:13px;line-height:1.45}
  .note .c{font-size:13px;line-height:1.45;color:#ffd38a;margin-top:3px}
  .note .m{display:inline-block;font-size:11px;background:#e5484d;color:#fff;border-radius:999px;padding:0 7px;margin-right:4px}
  .note .acts{display:flex;gap:4px;margin-top:6px}
  .empty{font-size:13px;color:#8a8d95;line-height:1.6;padding:8px 2px}
  input{background:#2a2d34;color:#e8e8ea;border:1px solid #3a3d45;border-radius:7px;padding:5px 8px;font:12.5px ui-monospace,monospace;width:120px}
  h4{font-size:11.5px;letter-spacing:.02em;color:#8a8d95;margin:14px 0 6px;font-weight:600}
  .diff{font-size:13.5px;line-height:1.6;background:#1d1f24;border:1px solid #30333a;border-radius:8px;padding:8px 10px;margin-bottom:6px}
  .diff del{background:rgba(229,72,77,.25);color:#ff9592;text-decoration:line-through}
  .diff ins{background:rgba(48,164,108,.25);color:#7ee2a8;text-decoration:none}
  .tag{font-size:11px;border-radius:5px;padding:1px 6px;margin-right:4px}
  .tag.a{background:rgba(48,164,108,.25);color:#7ee2a8}
  .tag.r{background:rgba(229,72,77,.25);color:#ff9592}
  .tag.n{background:rgba(0,144,255,.25);color:#8ec8f6}
  .scn{font-size:12.5px;padding:5px 6px;border-radius:6px;cursor:pointer;display:flex;gap:6px;align-items:baseline}
  .scn:hover{background:#23262c}
  .scn.cur{background:#2a2d34}
  .muted{color:#8a8d95;font-size:12px}
  .old{position:fixed;left:16px;bottom:16px;z-index:2147482998;width:560px;height:360px;background:#16181c;border:1px solid #30333a;border-radius:10px;overflow:hidden;display:none;resize:both;box-shadow:0 10px 30px rgba(0,0,0,.4)}
  .old.show{display:block}
  .old .hd{height:26px;font-size:11.5px;color:#a0a3ab;display:flex;align-items:center;gap:8px;padding:0 8px;border-bottom:1px solid #30333a}
  .old .hd b{color:#fff}
  .old .vp{position:absolute;top:26px;left:0;right:0;bottom:0;overflow:hidden}
  .old iframe{border:0;width:200%;height:200%;transform:scale(.5);transform-origin:0 0;background:#fff}
  .old .gone{position:absolute;inset:26px 0 0 0;display:none;align-items:center;justify-content:center;font-size:13px;color:#a0a3ab;background:rgba(22,24,28,.9)}
  .toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483002;background:#30a46c;color:#fff;font-size:13px;padding:8px 14px;border-radius:8px;opacity:0;transition:opacity .2s;pointer-events:none}
  .toast.show{opacity:1}
  </style>
  <div class="pill"><button id="bR" title="审阅模式：在画面上框选，或在别处选中文字">审阅<kbd>R</kbd></button><button id="bD" title="标注列表与版本改动">抽屉<kbd>D</kbd></button></div>
  <div class="pop" id="pop"></div>
  <div class="drawer" id="drawer">
    <div class="tabs"><button data-t="notes" id="tN">标注</button><button data-t="diff" id="tC">改动</button><button class="x" id="dX" title="关闭 (D)">✕</button></div>
    <div class="body" id="dBody"></div>
  </div>
  <div class="old" id="old"><div class="hd">旧版 <b id="oldRev"></b><span id="oldWhere"></span><span style="flex:1"></span><button class="btn sm" id="oldX">✕</button></div>
    <div class="vp"><iframe id="oldF" title="old version"></iframe></div><div class="gone" id="oldGone">旧版没有这一场</div></div>
  <div class="toast" id="toast"></div>`;
  const $ = id => root.getElementById(id);

  function toast(t, bad) {
    const el = $("toast");
    el.textContent = t;
    el.style.background = bad ? "#e5484d" : "#30a46c";
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  /* ------------------------------------------------------------ review mode */
  function setOn(v) {
    S.on = v;
    $("bR").classList.toggle("on", v);
    if (layer) layer.classList.toggle("on", v);
    if (!v) closePop();
    paint();
  }
  $("bR").onclick = () => setOn(!S.on);
  $("bD").onclick = () => setDrawer(!S.drawer);

  document.addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.composedPath().includes(host)) return;
    if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement && document.activeElement.tagName) || "")) return;
    if (e.key === "r" || e.key === "R") { e.preventDefault(); e.stopImmediatePropagation(); setOn(!S.on); }
    else if (e.key === "d" || e.key === "D") { e.preventDefault(); e.stopImmediatePropagation(); setDrawer(!S.drawer); }
    else if (e.key === "Escape" && $("pop").classList.contains("show")) closePop();
  }, true);

  /* drag a box on the stage */
  const cam = () => { const p = pos(); return p ? (p.sc.el.querySelector(".cam") || p.sc.el) : null; };
  function toSvg(x, y) {
    const g = cam(); if (!g) return [0, 0];
    const m = g.getScreenCTM().inverse();
    const pt = new DOMPoint(x, y).matrixTransform(m);
    return [pt.x, pt.y];
  }
  function toScreen(x, y) {
    const g = cam(); if (!g) return [0, 0];
    const pt = new DOMPoint(x, y).matrixTransform(g.getScreenCTM());
    return [pt.x, pt.y];
  }
  function visible(el, top) {
    for (let e = el; e && e !== top; e = e.parentNode) {
      if (e.nodeType !== 1) continue;
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) return false;
    }
    return true;
  }
  const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

  let drag = null;
  if (layer) {
    layer.addEventListener("pointerdown", e => {
      if (!S.on || e.button !== 0) return;
      const pin = e.target.closest(".rv-pin");
      e.preventDefault(); e.stopPropagation();
      if (pin) { const n = S.notes.find(n => n.id === pin.dataset.id); if (n) openPop(n, pin.getBoundingClientRect()); return; }
      closePop();
      const r = layer.getBoundingClientRect();
      drag = { x0: e.clientX, y0: e.clientY, r, el: document.createElement("div") };
      drag.el.className = "rv-sel";
      layer.appendChild(drag.el);
      layer.setPointerCapture(e.pointerId);
      move(e);
    });
    const move = e => {
      if (!drag) return;
      const x1 = Math.min(drag.x0, e.clientX), x2 = Math.max(drag.x0, e.clientX);
      const y1 = Math.min(drag.y0, e.clientY), y2 = Math.max(drag.y0, e.clientY);
      Object.assign(drag.el.style, { left: x1 - drag.r.left + "px", top: y1 - drag.r.top + "px", width: x2 - x1 + "px", height: y2 - y1 + "px" });
      drag.box = { left: x1, top: y1, right: x2, bottom: y2 };
    };
    layer.addEventListener("pointermove", move);
    layer.addEventListener("pointerup", e => {
      if (!drag) return;
      move(e);
      let b = drag.box;
      const sel = drag.el;
      drag = null;
      if (b.right - b.left < 6 && b.bottom - b.top < 6) b = { left: b.left - 4, top: b.top - 4, right: b.right + 4, bottom: b.bottom + 4 };
      const n = pickStage(b);
      openPop(n, b, sel);
    });
    ["click", "mousedown", "touchstart", "touchend"].forEach(t => layer.addEventListener(t, e => { if (S.on) e.stopPropagation(); }));
  }

  function base() {
    const p = pos();
    if (!p) return { page: PAGE };
    return { page: PAGE, scene: p.sc.id, sceneNo: p.i + 1, sceneCount: SC_OF(window).length, sceneTitle: p.sc.title,
             step: p.k, stepCount: p.sc.steps.length, narration: p.sc.steps[p.k] };
  }
  function pickStage(b) {
    const p = pos(), n = base();
    const texts = [];
    let kind = "stage";
    if (p) {
      const svg = p.sc.el;
      svg.querySelectorAll("text").forEach(t => {
        if (!visible(t, svg)) return;
        if (!hit(t.getBoundingClientRect(), b)) return;
        const s = norm(t.textContent);
        if (s && !texts.includes(s)) texts.push(s);
      });
    }
    const narr = document.getElementById("narr");
    let sub = "";
    if (narr && norm(narr.textContent) && visible(narr, document.body) && hit(narr.getBoundingClientRect(), b)) sub = norm(narr.textContent);
    if (!texts.length && sub) kind = "narration";
    if (sub) texts.push(sub);
    const [x1, y1] = toSvg(b.left, b.top), [x2, y2] = toSvg(b.right, b.bottom);
    return { ...n, kind, texts, box: [x1, y1, x2, y2].map(v => Math.round(v)), markers: [], comment: "" };
  }

  /* select text anywhere else */
  document.addEventListener("mouseup", e => {
    if (!S.on || e.composedPath().includes(host)) return;
    setTimeout(() => {
      const sel = getSelection();
      if (!sel || sel.isCollapsed) return;
      const text = norm(sel.toString());
      if (!text) return;
      const node = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
      if (!node || (layer && layer.contains(node))) return;
      const n = base();
      n.texts = [text]; n.markers = []; n.comment = "";
      if (node.closest("#title, .caption, #eyebrow")) n.kind = "title";
      else if (node.closest("#narr, #narrFull")) n.kind = "narration";
      else if (node.closest(".transcript, details, article")) {
        n.kind = "article";
        const sec = node.closest("section");
        const h = sec && sec.querySelector("h3, h2");
        if (h) n.section = norm(h.textContent);
        delete n.scene;
      } else n.kind = "page";
      openPop(n, sel.getRangeAt(0).getBoundingClientRect());
    }, 0);
  });

  /* ------------------------------------------------------------ the note box */
  let popNote = null, popSel = null;
  function closePop() {
    $("pop").classList.remove("show");
    if (popSel) popSel.remove();
    popSel = null; popNote = null;
  }
  function whereLine(n) {
    let w = `<code>${esc(n.page)}</code>`;
    if (n.scene) w += ` · 第 ${n.sceneNo}/${n.sceneCount} 场 <code>#${esc(n.scene)}</code>「${esc(n.sceneTitle)}」· 第 ${n.step + 1}/${n.stepCount} 步`;
    if (n.section) w += ` · 小节「${esc(n.section)}」`;
    if (n.box && n.kind !== "article") w += ` · x ${n.box[0]}–${n.box[2]}, y ${n.box[1]}–${n.box[3]}`;
    if (n.src && n.src.length) w += `<br>源码：` + n.src.map(s => `<code>${esc(s.file)}:${s.line}</code>`).join(", ");
    return w;
  }
  const KIND = { stage: "画面", narration: "字幕", title: "标题", article: "文章", page: "页面" };
  function openPop(n, rect, selEl) {
    popNote = JSON.parse(JSON.stringify(n));
    popSel = selEl || null;
    const pop = $("pop");
    const marks = S.markers.concat((popNote.markers || []).filter(m => !S.markers.includes(m)));
    pop.innerHTML = `
      <div class="where">${whereLine(popNote)}</div>
      <div class="picked"><span class="k">${KIND[popNote.kind] || ""}</span>${popNote.texts && popNote.texts.length ? popNote.texts.map(t => "“" + esc(t) + "”").join("　") : '<span class="muted">（这块区域没有文字，记下的是位置）</span>'}</div>
      <div class="chips">${marks.map(m => `<button class="chip ${popNote.markers.includes(m) ? "on" : ""}" data-m="${esc(m)}">${esc(m)}</button>`).join("")}<button class="chip add" id="mAdd">＋</button></div>
      <textarea id="cmt" placeholder="想说的（可空）。⌘↵ 保存，⇧⌘↵ 带到对话">${esc(popNote.comment || "")}</textarea>
      <div class="row">${popNote.id ? '<button class="btn sm" id="pDel">删除</button>' : ""}<span class="sp"></span>
        <button class="btn" id="pX">取消</button><button class="btn" id="pSave">保存</button><button class="btn pri" id="pChat">带到对话</button></div>`;
    pop.querySelectorAll(".chip[data-m]").forEach(c => c.onclick = () => {
      const m = c.dataset.m, i = popNote.markers.indexOf(m);
      if (i < 0) popNote.markers.push(m); else popNote.markers.splice(i, 1);
      c.classList.toggle("on", i < 0);
    });
    $("mAdd").onclick = () => {
      const m = prompt("新标记");
      if (!m) return;
      if (!S.markers.includes(m)) S.markers.push(m);
      try { localStorage.setItem("rv-markers", JSON.stringify(S.markers)); } catch (e) { /* ignore */ }
      popNote.markers.push(m);
      openPop(popNote, rect, popSel);
    };
    $("pX").onclick = closePop;
    $("pSave").onclick = () => save(false);
    $("pChat").onclick = () => save(true);
    if ($("pDel")) $("pDel").onclick = () => del(popNote.id);
    $("cmt").onkeydown = e => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(e.shiftKey); }
      if (e.key === "Escape") { e.preventDefault(); closePop(); }
    };
    pop.classList.add("show");
    const W = 380, H = pop.offsetHeight;
    let x = rect.right + 12, y = rect.top;
    if (x + W > innerWidth - 8) x = Math.max(8, rect.left - W - 12);
    if (x < 8) x = Math.min(innerWidth - W - 8, Math.max(8, rect.left));
    if (y + H > innerHeight - 8) y = Math.max(8, innerHeight - H - 8);
    pop.style.left = x + "px"; pop.style.top = y + "px";
    setTimeout(() => $("cmt").focus({ preventScroll: true }), 0);
  }
  async function copy(text) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { /* the server copies instead */ }
    if (!ok) { const r = await post("clip", { text }); ok = r.ok; }
    return ok;
  }
  async function save(toChat) {
    const n = popNote;
    n.comment = $("cmt").value.trim();
    const r = await post("notes", n);
    if (r.error) { toast("没保存：" + r.error, true); return; }
    closePop();
    await loadNotes();
    if (toChat) toast((await copy(r.chat)) ? "已复制，粘贴到对话框里" : "复制失败，内容在 .review/notes.md", false);
    else toast("已保存");
  }
  async function del(id) {
    await json(API + "notes?id=" + encodeURIComponent(id), { method: "DELETE" });
    closePop();
    await loadNotes();
  }

  /* ------------------------------------------------------------ notes on the stage */
  async function loadNotes() {
    S.notes = await json(API + "notes");
    paint();
    if (S.drawer) drawer();
  }
  function paint() {
    if (!layer) return;
    layer.querySelectorAll(".rv-pin,.rv-add").forEach(e => e.remove());
    const p = pos();
    if (!p) return;
    const lr = layer.getBoundingClientRect();
    if (S.on || S.drawer) {
      S.notes.filter(n => !n.done && n.page === PAGE && n.scene === p.sc.id && n.step === p.k && n.box && n.kind !== "article").forEach(n => {
        const [x1, y1] = toScreen(n.box[0], n.box[1]), [x2, y2] = toScreen(n.box[2], n.box[3]);
        const d = document.createElement("div");
        d.className = "rv-pin"; d.dataset.id = n.id;
        Object.assign(d.style, { left: x1 - lr.left + "px", top: y1 - lr.top + "px", width: Math.max(8, x2 - x1) + "px", height: Math.max(8, y2 - y1) + "px" });
        d.innerHTML = `<b>${esc((n.markers || []).join(" · ") || "注")}</b>`;
        d.title = n.comment || "";
        layer.appendChild(d);
      });
    }
    if (S.diff && S.diff.ok) {
      const ch = stageChange(p.sc.id, p.k);
      if (ch) ch.addedEls.forEach(el => {
        const r = el.getBoundingClientRect();
        if (!r.width) return;
        const d = document.createElement("div");
        d.className = "rv-add";
        Object.assign(d.style, { left: r.left - lr.left - 3 + "px", top: r.top - lr.top - 2 + "px", width: r.width + 6 + "px", height: r.height + 4 + "px" });
        d.innerHTML = "<b>新</b>";
        layer.appendChild(d);
      });
    }
  }

  /* ------------------------------------------------------------ the drawer */
  function setDrawer(v) {
    S.drawer = v;
    $("bD").classList.toggle("on", v);
    $("drawer").classList.toggle("show", v);
    root.querySelector(".pill").style.right = v ? "416px" : "16px";
    if (v) drawer();
    paint();
  }
  $("dX").onclick = () => setDrawer(false);
  $("tN").onclick = () => { S.tab = "notes"; drawer(); };
  $("tC").onclick = () => { S.tab = "diff"; drawer(); };

  function drawer() {
    $("tN").classList.toggle("on", S.tab === "notes");
    $("tC").classList.toggle("on", S.tab === "diff");
    const open = S.notes.filter(n => !n.done).length;
    $("tN").textContent = `标注 ${open ? "(" + open + ")" : ""}`;
    $("tC").textContent = S.diff && S.diff.ok ? `改动 (${S.diff.changed.length})` : "改动";
    if (S.tab === "notes") notesTab(); else diffTab();
  }

  function notesTab() {
    const body = $("dBody");
    const list = S.notes.filter(n => S.all || n.page === PAGE).slice().reverse();
    const open = list.filter(n => !n.done);
    body.innerHTML = `
      <div class="bar"><button class="btn pri sm" id="allChat" ${open.length ? "" : "disabled"}>全部带到对话 (${open.length})</button>
        <label><input type="checkbox" id="allPages" ${S.all ? "checked" : ""} style="width:auto"> 所有页面</label></div>
      ${list.length ? "" : `<div class="empty">还没有标注。按 <b>R</b> 进入审阅模式，在画面上拖一个框，或者在标题、文章里选中一段文字。</div>`}
      ${list.map(n => `<div class="note ${n.done ? "done" : ""}" data-id="${n.id}">
        <div class="w">${n.page !== PAGE ? esc(n.page) + " · " : ""}${n.scene ? `#${esc(n.scene)} · 第 ${n.step + 1} 步` : esc(KIND[n.kind] || "")}${n.section ? " · " + esc(n.section) : ""}</div>
        <div class="t">${(n.markers || []).map(m => `<span class="m">${esc(m)}</span>`).join("")}${(n.texts || []).map(t => "“" + esc(t.length > 90 ? t.slice(0, 90) + "…" : t) + "”").join(" ")}</div>
        ${n.comment ? `<div class="c">${esc(n.comment)}</div>` : ""}
        <div class="acts"><button class="btn sm" data-a="chat">带到对话</button><button class="btn sm" data-a="done">${n.done ? "重开" : "改好了"}</button><button class="btn sm" data-a="edit">编辑</button><button class="btn sm" data-a="del">删除</button></div>
      </div>`).join("")}`;
    $("allPages").onchange = e => { S.all = e.target.checked; notesTab(); };
    $("allChat").onclick = async () => {
      const r = await post("clip", { ids: open.map(n => n.id) });
      if (r.ok || (await copy(r.text))) toast(`已复制 ${open.length} 条，粘贴到对话框里`);
    };
    body.querySelectorAll(".note").forEach(el => {
      const n = S.notes.find(x => x.id === el.dataset.id);
      el.onclick = async e => {
        const a = e.target.dataset && e.target.dataset.a;
        if (a === "chat") { const r = await post("clip", { ids: [n.id] }); if (r.ok || (await copy(r.text))) toast("已复制，粘贴到对话框里"); return; }
        if (a === "done") { await post("notes", { id: n.id, done: !n.done }); loadNotes(); return; }
        if (a === "del") { if (confirm("删除这条标注？")) del(n.id); return; }
        if (n.page !== PAGE) { location.href = "/" + n.page.replace(/index\.html$/, "") + "?review=1" + (n.scene ? "#" + n.scene : ""); return; }
        if (n.scene && player()) { await goto(window, n.scene, n.step); await sleep(450); paint(); }
        if (a === "edit") { setOn(true); openPop(n, el.getBoundingClientRect()); }
        else if (n.kind === "article") {
          const box = document.querySelector("details.transcript, details");
          if (box) { box.open = true; setTimeout(() => findText(n.texts[0]), 300); }
        }
      };
    });
  }
  function findText(t) {
    if (!t || !window.find) return;
    getSelection().removeAllRanges();
    window.find(t.slice(0, 60));
  }

  /* ------------------------------------------------------------ changes since a revision */
  function tokens(s) { return String(s).match(/[　-鿿＀-￯]|[A-Za-z0-9_'’.%+\-−×]+|\s+|./g) || []; }
  function wordDiff(a, b) {
    const A = tokens(a), B = tokens(b), n = A.length, m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0, out = "", del = "", ins = "";
    const flush = () => { if (del) out += `<del>${esc(del)}</del>`; if (ins) out += `<ins>${esc(ins)}</ins>`; del = ins = ""; };
    while (i < n && j < m) {
      if (A[i] === B[j]) { flush(); out += esc(A[i]); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) del += A[i++];
      else ins += B[j++];
    }
    while (i < n) del += A[i++];
    while (j < m) ins += B[j++];
    flush();
    return out;
  }
  /* the text visible at step k, read from the step attributes (no layout needed) */
  function texts(win, id, k) {
    const A = SC_OF(win), sc = A && A.find(s => s.id === id);
    if (!sc || !sc.el) return [];
    const out = [];
    sc.el.querySelectorAll("text").forEach(t => {
      for (let e = t; e && e !== sc.el; e = e.parentNode) {
        if (e.nodeType !== 1) continue;
        const s = e.getAttribute("data-s"), x = e.getAttribute("data-x");
        if ((s != null && +s > k) || (x != null && k >= +x)) return;
      }
      let s = norm(t.textContent);
      const d = t.dataset || {};
      if (d.count != null && d.fmt) { const dec = +(d.dec || 0); s = d.fmt.replace("{}", (+d.count).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec })); }
      if (s) out.push({ s, el: t });
    });
    return out;
  }
  function stageChange(id, k) {
    if (!S.oldWin || !ready(S.oldWin)) return null;
    const now = texts(window, id, k), old = texts(S.oldWin, id, k);
    const bag = {};
    old.forEach(o => { bag[o.s] = (bag[o.s] || 0) + 1; });
    const added = [], addedEls = [];
    now.forEach(o => { if (bag[o.s]) bag[o.s]--; else { added.push(o.s); addedEls.push(o.el); } });
    const removed = [];
    Object.entries(bag).forEach(([s, c]) => { for (let i = 0; i < c; i++) removed.push(s); });
    return { added, addedEls, removed };
  }

  async function runDiff(rev) {
    S.rev = rev;
    if (!rev) { S.diff = null; markRail(); drawer(); return; }
    const r = await json(API + "scenes?page=" + encodeURIComponent(PAGE) + "&rev=" + encodeURIComponent(rev));
    if (r.error || !r.old) { S.diff = { ok: false, error: r.error || "这个版本里没有这一页" }; drawer(); return; }
    const old = {}; r.old.forEach(s => { old[s.id] = s; });
    const cur = {}; r.cur.forEach(s => { cur[s.id] = s; });
    const changed = [], fresh = [], gone = r.old.filter(s => !cur[s.id]);
    r.cur.forEach(s => {
      const o = old[s.id];
      if (!o) { fresh.push(s.id); return; }
      if (o.title !== s.title || JSON.stringify(o.steps) !== JSON.stringify(s.steps)) changed.push(s.id);
    });
    S.diff = { ok: true, rev, old, cur, order: r.cur, changed, fresh, gone, stageChanged: [] };
    await loadOld(rev);
    markRail();
    drawer();
    paint();
  }
  function loadOld(rev) {
    return new Promise(res => {
      const f = $("oldF");
      $("oldRev").textContent = rev;
      f.onload = async () => {
        S.oldWin = f.contentWindow;
        for (let t = 0; t < 80 && !ready(S.oldWin); t++) await sleep(50);
        // scenes whose stage text changed, at any step
        if (S.diff && S.diff.ok) {
          S.diff.stageChanged = S.diff.order.filter(s => S.diff.old[s.id] && s.steps.some((_, k) => { const c = stageChange(s.id, k); return c && (c.added.length || c.removed.length); })).map(s => s.id);
        }
        syncOld();
        res();
      };
      f.src = "/__rev__/" + encodeURIComponent(rev) + "/" + PAGE.split("/").map(encodeURIComponent).join("/");
    });
  }
  async function syncOld() {
    if (!S.oldOn || !S.oldWin) return;
    const p = pos();
    if (!p) return;
    const ok = await goto(S.oldWin, p.sc.id, p.k);
    $("oldGone").style.display = ok ? "none" : "flex";
    const o = pos(S.oldWin);
    $("oldWhere").textContent = ok && o ? `#${p.sc.id} · 第 ${o.k + 1}/${o.sc.steps.length} 步` : "";
  }
  $("oldX").onclick = () => { S.oldOn = false; $("old").classList.remove("show"); drawer(); };

  function markRail() {
    document.querySelectorAll("button.rv-chg, button.rv-new").forEach(b => b.classList.remove("rv-chg", "rv-new"));
    const A = SC_OF(window);
    if (!S.diff || !S.diff.ok || !A) return;
    const segs = [...document.querySelectorAll("#rail button")];
    A.forEach((sc, i) => {
      const b = segs.find(x => { const l = x.getAttribute("aria-label") || ""; return l.endsWith(sc.title) && /\d+/.exec(l) && +/\d+/.exec(l)[0] === i + 1; }) || null;
      if (!b) return;
      if (S.diff.fresh.includes(sc.id)) b.classList.add("rv-new");
      else if (S.diff.changed.includes(sc.id) || S.diff.stageChanged.includes(sc.id)) b.classList.add("rv-chg");
    });
  }

  function diffTab() {
    const body = $("dBody");
    const D = S.diff;
    let h = `<div class="bar"><input id="rev" value="${esc(S.rev || "HEAD")}" placeholder="HEAD~1" title="git 版本：HEAD, HEAD~3, 一个 commit, 一个分支">
      <button class="btn pri sm" id="go">比较</button>
      ${["HEAD", "HEAD~1", "HEAD~5"].map(r => `<button class="btn sm" data-r="${r}">${r}</button>`).join("")}</div>`;
    if (!D) h += `<div class="empty">把现在的文件（含没提交的改动）和一个 git 版本比较：旁白逐词标出删改，画面上新出现的文字用绿框圈出，还可以把旧版并排放在左下角，跟着同一步走。</div>`;
    else if (!D.ok) h += `<div class="empty">比较不了：${esc(D.error)}</div>`;
    else {
      const p = pos();
      if (p) {
        const o = D.old[p.sc.id];
        h += `<h4>这一步 · #${esc(p.sc.id)} 第 ${p.k + 1} 步</h4>`;
        if (!o) h += `<div class="diff"><span class="tag n">新的一场</span>${esc(p.sc.steps[p.k])}</div>`;
        else {
          if (o.title !== p.sc.title) h += `<div class="diff"><span class="muted">标题</span> ${wordDiff(o.title, p.sc.title)}</div>`;
          const os = o.steps[p.k];
          h += os == null ? `<div class="diff"><span class="tag n">新的一步</span>${esc(p.sc.steps[p.k])}</div>`
            : os === p.sc.steps[p.k] ? `<div class="diff muted">旁白没改</div>` : `<div class="diff">${wordDiff(os, p.sc.steps[p.k])}</div>`;
          if (p.k === p.sc.steps.length - 1 && o.steps.length > p.sc.steps.length)
            h += o.steps.slice(p.sc.steps.length).map(s => `<div class="diff"><span class="tag r">删掉的一步</span><del>${esc(s)}</del></div>`).join("");
          const c = stageChange(p.sc.id, p.k);
          if (c && (c.added.length || c.removed.length)) {
            h += `<div class="diff">${c.added.map(s => `<span class="tag a">+</span>${esc(s)}`).join("<br>")}${c.added.length && c.removed.length ? "<br>" : ""}${c.removed.map(s => `<span class="tag r">−</span><del>${esc(s)}</del>`).join("<br>")}</div>`;
          } else if (c) h += `<div class="diff muted">画面上的文字没改${D.changed.includes(p.sc.id) ? "" : "（图形本身的改动看并排旧版）"}</div>`;
        }
        h += `<div class="bar" style="margin-top:6px"><button class="btn ${S.oldOn ? "" : "blue"} sm" id="oldOn">${S.oldOn ? "收起旧版" : "并排看旧版"}</button><span class="muted">旧版静音，跟着这一步走</span></div>`;
      }
      const all = D.order.filter(s => D.changed.includes(s.id) || D.fresh.includes(s.id) || D.stageChanged.includes(s.id));
      h += `<h4>有改动的场 (${all.length + D.gone.length})</h4>`;
      if (!all.length && !D.gone.length) h += `<div class="empty">和 ${esc(D.rev)} 相比，这一页的旁白和画面文字都没改。</div>`;
      h += all.map(s => {
        const tags = (D.fresh.includes(s.id) ? '<span class="tag n">新</span>' : "") + (D.changed.includes(s.id) ? '<span class="tag a">旁白</span>' : "") + (D.stageChanged.includes(s.id) ? '<span class="tag a">画面</span>' : "");
        return `<div class="scn ${p && p.sc.id === s.id ? "cur" : ""}" data-id="${esc(s.id)}">${tags}<span>${esc(s.title)}</span></div>`;
      }).join("");
      h += D.gone.map(s => `<div class="scn"><span class="tag r">删了</span><span><del>${esc(s.title)}</del></span></div>`).join("");
    }
    body.innerHTML = h;
    $("go").onclick = () => runDiff($("rev").value.trim());
    $("rev").onkeydown = e => { if (e.key === "Enter") runDiff($("rev").value.trim()); };
    body.querySelectorAll("[data-r]").forEach(b => b.onclick = () => runDiff(b.dataset.r));
    if ($("oldOn")) $("oldOn").onclick = () => { S.oldOn = !S.oldOn; $("old").classList.toggle("show", S.oldOn); syncOld(); drawer(); };
    body.querySelectorAll(".scn[data-id]").forEach(el => el.onclick = async () => {
      const s = S.diff.cur[el.dataset.id];
      let k = 0;
      const o = S.diff.old[s.id];
      if (o) { k = s.steps.findIndex((t, i) => t !== o.steps[i]); if (k < 0) k = 0; }
      await goto(window, s.id, k);
    });
  }

  /* ------------------------------------------------------------ follow the player */
  setInterval(() => {
    const p = pos();
    const k = p ? p.i + ":" + p.k : "";
    if (k === S.posKey) return;
    S.posKey = k;
    closePopIfStale();
    setTimeout(paint, 650);   // after the entrance animations
    paint();
    if (S.drawer && S.tab === "diff") diffTab();
    syncOld();
  }, 250);
  function closePopIfStale() { if (popNote && !popNote.id && popNote.scene && popSel) closePop(); }
  addEventListener("resize", () => paint());

  /* ------------------------------------------------------------ start */
  (async () => {
    const cfg = await json(API + "config").catch(() => ({ markers: [] }));
    let extra = [];
    try { extra = JSON.parse(localStorage.getItem("rv-markers") || "[]"); } catch (e) { /* ignore */ }
    S.markers = [...new Set([...(cfg.markers || []), ...extra])];
    await loadNotes();
    if (qs.get("review") === "1") setOn(true);
    if (S.rev) { S.tab = "diff"; setDrawer(true); runDiff(S.rev); }
  })();
})();
