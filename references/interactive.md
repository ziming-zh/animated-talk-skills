# Interactive companion pages: one question the talk didn't answer

A talk can have an interactive companion, a page without voice that the reader acts on. It never replaces the talk. Most talks should not have one. Read `visuals.md` too: its rules (one thing moving, a result sentence, reduced motion) apply here.

## 1. The insight test: does the page exist at all?

> **By acting, does the reader find out something they could not have predicted from the talk?**

A page that passes exists. A page that fails is deleted, with every way in: the talk's footer link, the lists that point to it, the home pages, the README, and its sources. History keeps the old version. Decide this before designing anything. No layout, walkthrough or realism rescues a page that fails it.

How the author got here. Infra 201 had 60 companion pages, built in turn as live simulations, on-call consoles, profiler views, dashboards to debug from, anatomy benches and trajectory viewers. Each later got a walkthrough. Then the author opened an agent-loop page: three toggles making eight combinations, a quiz, three question cards and two replays. They said they couldn't tell what the page was for, that it had too many toggles, that as a reader they got nothing out of it, and that it was just fiddling with toggles, with no insight. The "experiment" was choosing the obviously wrong option and watching it fail, which confirms the talk instead of teaching. Measured against the test, 7 of the 45 tool pages passed. The rest, and the walkthroughs on them, were deleted.

**What passes.** Almost every page that passed has the same shape. The talk states one result. The page's one control shows where that result stops holding, which the talk never says:
- **a crossover**: FP8 made a layer faster at width 4,096; at 1,024 it is slower, and the two tie at 2,048;
- **an optimum or a narrow window**: a token budget that meets both latency targets only from 4 to 6;
- **a regime that flips**: checkpointing saves nothing on the peak until the sequence is long enough for backward, not the optimizer update, to set it;
- **a budget eaten by a fixed cost**: the faster loop can lose 15 minutes, but recovery alone takes 12, so a failure must come within 3 minutes of the checkpoint;
- **a ranking that reverses**: a smaller model serves fewer requests than a bigger one, because it keeps four times the KV cache per token.

**What fails:**
- toggles whose every outcome the talk already stated;
- picking the obviously bad option to watch it break;
- a quiz on what the talk said;
- a realistic tool screen (a dashboard, console, profiler) with no question the reader can't already answer;
- a figure that only illustrates a formula the text derives (keep it as a still figure, with no controls).

## 2. The shape of a page that passes: one question, one action

1. **The question as the heading**, building on the talk's result and moving one input ("Checkpointing lowered the peak by only 0.5 GiB at 2,048 tokens. What does it save at 1,024?"). One sentence of setup under it.
2. **2–4 predictions.** The right one is the answer most readers get wrong. Pick the distractors from intuitive answers, the best of them being the talk's own number used the obvious way ("within 15 minutes, its whole budget"). The figure stays hidden until the reader picks, so the answer is never on screen before the guess.
3. **The reveal**: right or not, then the result at the question's point and the reason, every number computed.
4. **One control and one figure.** The control is the input that moves the answer, over a range that covers both sides of the change (log scale for sizes that span decades). The figure draws at most three lines across that whole range, plus any limits as dashed lines, with the current value marked. A caption under it says what holds at the current value and why, with numbers.
5. **One line** saying what to drag and what to look for.
6. **The assumptions, folded** under one `<details>`.

There are no other controls, question cards, stage chips, logs, or walkthrough. The walkthrough was an attempt to order a busy page. A page this small needs none.

**Text budget** (English words / Chinese characters): question 25/60, setup 25/50, a choice 10/22, reveal 55/110, caption 45/90 at every value, the action line 25/50.

**A reading page** (worked notes with one figure inside them) gets the test per figure. If moving the figure's control teaches something the notes don't say, keep the control and put one prediction in front of it, with the figure hidden until the pick. Otherwise the figure is still, at its starting value, and its controls go.

## 3. Finding the question

- **Start from the talk's own model and numbers.** The result the talk states must come out exactly as the talk says it.
- **Don't add a mechanism the talk set aside.** A page that made a failure land before a checkpoint "was ready" relied on a write time the talk had explicitly set to zero, and on a number the reader never saw. That is a trick, not an insight. Everything the reader needs to reason to the answer is in the talk or the setup line.
- **Find the change with the model, not by guessing.** Sweep the input and look for where the answer flips; if there is no such point, the talk doesn't get a page.
- **Make a simulation deterministic.** A random-arrival simulation becomes the back-of-envelope formula it was checked against. Run nothing per slider value that the page can't compute at once.
- **Check before it ships**: a headless check of shape, budgets and finite numbers at every control value in both languages, then a look in the browser at both ends of the control.

## Earlier formats, and what they left

Before the insight test, each question got a copy of the tool an engineer would open: a live simulation with the whole job on a map and a record over time; a set of frozen dashboards to reason from (one real alert, several incidents, suspects with checks); an on-call console; a profiler view; an anatomy bench; a trajectory viewer. Each looked real, and all of them failed the test as built. A tool screen gives the reader something to look at, not something to find out. Two lessons from them still hold when a page's one figure is drawn:
- **Realism comes from cheap things**: real defaults, real units and magnitudes, one axis shared by everything compared. 3D and particle effects add nothing.
- **Draw the parts the question is about.** A global menu for something that differs per part (one "weight format" for the whole model) hides the question.

## 4. Building one

- **One shared kit.** The shell HTML and the runtime JS are shared; each page's source holds only its model and text (`question`, `setup`, `choices`, `answer`, `reveal`, the control, the lines, the caption). Pages then look and behave alike, and a fix lands everywhere. Infra 201's are `templates/insight.html`, `templates/insight-kit.js` and `sources/<slug>/insight.js`; `sources/BRIEF-insight.md` is the brief for a worker writing one.
- **Pure functions.** Every line is a function of the control's value. The reveal and the caption are computed from the same functions, so the text and the figure can't disagree.
- **A headless check** (Infra 201's `scripts/insight_check.py`) fails on: more than one control or three lines; 2–4 choices missing; an answer index out of range; any text over budget; NaN, undefined or Infinity in any text or line at any control value; a walkthrough on the page.
- **The question goes into the page itself**, evaluated at build time, so it reads without scripts and an index can list the questions rather than a "Try" button. A list of "Try ↗" links told readers nothing about what they would find.
- **Real numbers with sources.** Use public model configs and hardware numbers, and the talk's own. Compute every number shown from its inputs.
- **Both languages.** Build the companion in every language the talk has. Text lives in one table per language, never in the drawing code.

## 5. Pitfalls we hit

- **Busy is not the same as lively.** A page with a flowing map, a close-up and a scrolling log all moving at once read as noise. The cure turned out to be the insight test, not a walkthrough: keep the one question and delete the rest.
- **Over-simplified tasks, and realistic ones with nothing to find.** Task cards ("make the number go below X") on toy models felt pointless. A realistic simulation at real scale felt lively at first, then had the same flaw: nothing in it the talk hadn't said. What works is one question whose answer surprises, on the talk's real numbers.
- **Choices the reader can't see.** A global menu for something that differs per part hides the question. Draw the parts.
- **Hidden bundles.** One option that silently changed two things (FP8 meaning FP8 weights and FP8 activations) left the reader unable to tell which one saved the time. One control, one change.
- **The verdict flickers.** A result sentence recomputed every frame jitters near a threshold. Compute it once per window, and change it only when the state holds for a moment.
- **Axes jump.** A chart's y-axis that rescales every frame makes a steady curve look unsteady. Use nice ticks, grow the axis in steps, and never shrink it during a run.
- **Annotations collide.** Several changes in a second stack their labels on top of each other. Merge annotations within one window, and offset the labels.
- **Clocks drift.** When simulated time and wall time are mixed, a curve labelled in seconds runs at the wrong speed. Keep one clock for the simulation, and convert only for display.
- **A canvas that grows forever.** A canvas sized from its own CSS height inside a flexible container grew a little every frame until the page couldn't open. Give canvases a fixed height, or size them from the container's width only.
- **No reduced-motion, no off-screen pause.** These were missing on almost every generated page. Put them in the kit, not in each page.
