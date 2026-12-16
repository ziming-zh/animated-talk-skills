# Exemplars: what the best interactive explainers do, and what to borrow

This is a study of well-regarded technical posts, done in December 2026. Open the source when a scene or a companion page needs a precedent. `visuals.md` gives the rules drawn from them, and `interactive.md` gives the page formats.

| Work | What the reader does | What to borrow |
|---|---|---|
| Thinking Machines Lab, Connectionism | types a number, flips a two-state toggle, presses play/replay | one idea per figure; two-state toggles and no sliders; a live sentence stating the result; motion only for time or order |
| Wenhao Chai's blog | watches an opening film that plays on scroll, drags a slider, judges a case | a headline, a grey conclusion line and a how-to-read line on every chart; a table toggle; `frame(t)` pure functions with `__seek(t)` |
| Bartosz Ciechanowski | rotates, scrubs time, drops a marker | the whole object first, then one new variable per figure; clarity by removing parts; time belongs to the reader |
| Red Blob Games, Bret Victor, Nicky Case, Distill | drags inputs and numbers in the text | the reader changes the input and the figure shows the output; up and down the ladder of abstraction; start from a question the reader cares about |
| samwho.dev, The Secret Lives of Data, RaftScope | sends requests, changes one parameter, scrubs, injects faults | 1–8 requests a second; time slowed 50–100×; one new complication per demo; the narration waits for a simulation state |
| LLM Visualization (Bycroft), Transformer Explainer (Polo Club) | steps through a 3D model, types text, expands one block | one block fully lit at a time; fixed colours for weights and intermediates; the surroundings fade but stay |
| Ultra-Scale Playbook (Hugging Face), How to Scale Your Model (JAX) | tunes a memory calculator, drags context length, opens exercise answers | a calculator right after the formula; compute and comm swimlanes; red, yellow and green roofline regions; real model presets |

## Notes per source

**Thinking Machines Lab** (thinkingmachines.ai/blog)
- **Defeating Nondeterminism in LLM Inference.**
  - It starts with a toy decimal float calculator, then an atomic-add loop where 6 cores pile into one cell in random order. That loop is one of the few animations allowed to repeat, because the randomness is the point.
  - Eleven kernel diagrams share one code: hue says which core, shade says its order in the reduction, and an output cell is cut into triangles, one per partial sum. After the first diagram, no legend is needed.
- **End-to-End 4-Bit Training.**
  - In the NVFP4 quantizer, every bit is a button.
  - A 16×16 tile has one two-state toggle for how the scale is grouped. The readout sentence underneath changes with it.
  - An EP timeline has three lanes and one 16-bit/8-bit toggle.
- **Motion.**
  - Each animation plays once at 25–60% visibility, then becomes Replay.
  - Tweens take 480–640 ms, ease-out, with a 10–120 ms stagger.
  - Under reduced motion, the figure jumps to its end.
  - Animation stops off screen.
- **Build.** Astro plus MDX, with hand-written vanilla JS producing SVG, loaded lazily per figure.

**Wenhao Chai** (wenhaochai.com)
- **The chart runtime.** One shared runtime, `article-charts.js`, gives every chart a headline, a grey dek with the conclusion, a caption on how to read it, a source, and a Table button.
- **One source of truth for motion.** Every animation is `frame(t)`. The same code plays on the page, renders stills for review through `__seek(t)`, and exports MP4 frame by frame with Playwright and ffmpeg.
- **Pacing.**
  - An opening film of 6 scenes, 39.8 s in all, with a progress bar split by scene and the sound off by default.
  - Actions build in 0.2–0.5 s, then hold on the number.
- **Other techniques.**
  - Toy plots run the real algorithm on a 120-point spiral.
  - Heavy simulation runs in Web Workers.
  - A slider sweeps once by itself on first view.
  - A walkthrough reveals step i at 400 + 700·i ms.
  - Penalty Bench makes the reader judge the clip before the verdict.
  - An agent trace types out commands in a terminal card, and artifacts pop out of it.
- **Maintained by a coding agent** (inferred from its comments). The `frame(t)` structure is what lets an agent check its own output.

**Bartosz Ciechanowski** (ciechanow.ski)
- Mechanical Watch turns the whole movement, then adds one subsystem per figure and removes parts that don't matter to the current point.
- Sound follows one enlarged molecule, not 26 million.
- Part names in the text use the same colour as the part in the figure.
- Readers get a slow-down slider, a frame scrubber and a global pause.

**Red Blob Games, Victor, Case, Distill**
- **Amit Patel (Red Blob Games).**
  - The reader changes the input and the figure shows the output.
  - Put variants side by side rather than making the reader toggle.
  - Keep the algorithm deterministic.
  - No control in one figure changes another figure.
  - Saturated colour only on small, important areas.
  - Sliders go below the figure.
- **Bret Victor.**
  - Ladder of Abstraction: control a parameter; step up to see a variable's whole range at once; step down to one instance.
  - Never force the reader to interact to learn.
- **Nicky Case.** Open on a question the reader cares about, climb in small concrete steps joined by "so" and "but", and end on an open question.
- **Josh Comeau.** One to three controls per widget, and a prediction before the reveal.

**samwho.dev, The Secret Lives of Data, RaftScope**
- **samwho, Load Balancing.**
  - 1–8 requests a second, and each demo adds one complication.
  - The comparison charts come from three separate 60 s runs, not from the animation the reader is watching.
  - He shows the median first, then reveals p95/p99.
- **samwho, Queueing and Retries.**
  - A request that gives up after 5 s is drawn hollow.
  - A failed request has spikes, and a client waiting to retry is a circular timer.
- **The Secret Lives of Data.**
  - The simulation runs at 1/50 of real time, but the text still says 150–300 ms.
  - The narration waits for `stateChange`.
  - Randomness is steered so that the phenomenon being described actually happens.
- **RaftScope.**
  - It defaults to 1/100× on a log-scale speed slider.
  - The reader can drag the timeline back and fork the playback.
  - Right-clicking a node injects a fault.
- **Production tools doing the same at scale.**
  - Gregg's latency heat map;
  - Honeycomb's trace waterfall, with red error spans and a click-through to the slowest trace;
  - OpenTelemetry's tail sampling;
  - Prometheus `for:` holds;
  - Grafana annotations;
  - the SRE workbook's advice to split a canary by version.

**ML systems explainers**
- **Ultra-Scale Playbook.**
  - A memory calculator with ten parameters plus precision, recompute and ZeRO toggles, and Llama presets.
  - Compute and comm swimlanes next to a real profiler trace.
- **How to Scale Your Model.**
  - Red, yellow and green roofline regions.
  - Exercises with folded answers.
  - A context-length slider splitting decode time into parameter load, KV load and FLOPs.
- **LLM Visualization.**
  - Blue for weights, green for intermediates, one block lit at a time.
  - Readers asked "why 48?" whenever a number had no reason beside it.
- **Transformer Explainer.**
  - It runs real GPT-2 in the browser.
  - Expanding a block fades the rest but keeps it visible, and hovering an output highlights its inputs.
- **Other examples.**
  - PyTorch memory snapshot: bytes over time, one band per allocation, a stack trace on hover.
  - vLLM: logical block, block table and physical block as three columns.
  - SGLang: radix-tree small multiples, with created in green, hit in blue and evicted in red.
  - Modal's GPU Glossary: one fixed colour per kind of hardware unit.

## Gaps none of them fill

These are open ground for an AI-infra series:
- an interactive serving engine or training cluster;
- a per-tensor dtype map (one well-known quantization guide never mentions the KV cache);
- a memory address × time map for fragmentation;
- checkpoint and recovery;
- a request animation combined with a dashboard on one page.
