# Pictures a viewer can follow: motion, interaction and pacing

These rules apply to every picture this skill makes: the scenes of a narrated talk, and the figures and live views of an interactive companion page (`interactive.md`). They come from two sources:
- a study (December 2026) of the technical posts readers single out as well made: Thinking Machines Lab's Connectionism, Wenhao Chai's blog, Bartosz Ciechanowski, Red Blob Games, Bret Victor, Nicky Case, Distill, samwho.dev, The Secret Lives of Data, RaftScope, Brendan Bycroft's LLM Visualization, Polo Club's Transformer Explainer, Hugging Face's Ultra-Scale Playbook and the JAX scaling book;
- the research on animation and learning.

What each source does and how it is built is in `exemplars.md`.

The short version: the best posts don't win by having more animation. They win by holding back:
- one idea per figure, one action per control;
- one thing moving at a time;
- a sentence that states the result;
- time that belongs to the reader.

## 1. What the evidence says, and what it doesn't

- **Animation earns its place only sometimes.** In meta-analyses, animation beats a static picture by a small margin on average (d ≈ 0.37 over 26 studies; g ≈ 0.23 in later, larger ones). Many studies where "animation won" also gave the animated group more information, interaction or a prediction task (Tversky, Morrison and Bétrancourt 2002).
- **Two conditions decide whether it helps** (Tversky et al.):
  - **congruence:** the picture's structure matches the structure of the idea;
  - **apprehension:** the viewer can actually perceive it. That means slow, simplified rather than realistic, and controllable.

  People also understand most continuous processes as a series of discrete steps.
- **Mayer's principles with the strongest support:**
  - **coherence:** cut what isn't needed (18 of 19 tests);
  - **signaling:** point at what matters (26 of 28);
  - **temporal contiguity:** words with the picture they describe (8 of 8);
  - **segmenting:** learner-paced chunks;
  - **pre-training:** teach the names of the parts before the process.
- **Animated transitions beat cuts, if staged** (Heer and Robertson 2007):
  - a transition broken into stages usually beats one interpolation;
  - about 1 second with slow-in/slow-out works best;
  - tracking errors grow with every extra element that moves.
- **For comparing trends, side-by-side static pictures beat animation.** Small multiples were faster and more accurate (Robertson et al. 2008, Brehmer et al. 2019). Animation was only better liked.
- **The eye follows the most salient change, not the most important one** (Lowe 1999). Whatever moves most wins the reader's attention, whether or not it is the point.
- **Learner control helps even when it's barely used.** Learners who could pause and step did better, with less load, although they rarely touched the controls (Hasler et al. 2007).
- **Predicting before seeing improves recall** (Kim, Reinecke and Hullman 2017).
- **Most readers never touch an interactive figure.** Figures from news sites put it at 10–15%. The conclusion must reach the readers who don't.
- **Not measured anywhere:** how many log lines a second a reader can follow, or how many moving objects one can track. The limits below are defaults extrapolated from the ~1 s transition results and from samwho's 1–8 requests a second, not measured thresholds.

## 2. Rules

1. **One thing moves at a time, and it is what the words are about right now.** Everything else holds still, greys out, or becomes a number that updates in place.
   - Lively and busy are different things. Lively means something always happens at the pace of the narration. Busy means several things compete for the eye at once.
   - When a page reads as busy, demote motion: a moving element becomes a static map with numbers on it, a scrolling log becomes counts, extra counters become one sentence. Don't delete the content.
2. **Show one instance and the aggregate. Don't show the crowd.** This is Victor's ladder of abstraction.
   - At most one lane animates individual items, and it adds no more than about 1–2 new objects a second.
   - Everything else goes into aggregates refreshed on a fixed window: rates, percentiles, counts, a heat map.
   - Let the reader step down from an aggregate to one instance (click a point to open that request's trace), and step up again.
   - No good explainer draws every request of a real load as a moving dot. samwho runs 1–8 requests a second. Ciechanowski follows one molecule out of millions.
3. **Slow time down, but say the real magnitude.**
   - Run the simulation at 1/50 to 1/100 of real time when individual events must be seen.
   - Write the real milliseconds or seconds in the text, as The Secret Lives of Data does for Raft's 150–300 ms election timeout.
4. **Animate only what is about time or order.**
   - Show structure with a static picture.
   - Show a comparison as two pictures side by side, not as a toggle the reader flips back and forth.
   - Use motion for a process, a schedule, an order of events, or a transition between two states the reader asked for.
5. **Play once, then hold.**
   - Start the animation when the figure is about a third visible, and end on its final state.
   - Offer Replay and Skip.
   - Loop only a phenomenon whose point is that every run differs, such as atomics adding in a different order each time. There, the loop is the argument.
6. **Time belongs to the reader.**
   - Give one pause for the whole page (Space), a step button for discrete events, and a speed control where speed matters.
   - When a simulated run reaches the state the text is about, pause it and say so in one line. The Secret Lives of Data waits for `stateChange` before the next sentence.
7. **Build fast, then hold on the number.**
   - An element builds in 0.2–0.5 s and then stays put while the viewer reads it.
   - A state transition takes 0.5–1 s, slow-in/slow-out.
   - When several things change, stage them (cause first, then effect), with 10–120 ms between elements in a group.
   - Wenhao Chai's rule is "fast where it should be fast, slow where it should be slow".
8. **Teach the parts before the process, at true scale.**
   - Show the whole object first, with every part named and sized by what it actually costs (bytes, time, count).
   - Then open one part in place while the rest fades but stays visible, as Transformer Explainer does.
   - Ciechanowski turns the whole watch before adding one subsystem per figure.
   - Put a dimension and a one-line reason beside each part. Readers of LLM Visualization kept asking "why 48?".
9. **Every figure states its result.**
   - The figure's head is the question, then a grey line with the conclusion, then a line on how to read it.
   - Under the figure goes one live sentence with numbers, rewritten when the state changes: "Quiet server: one decode step reads 15.6 GB, 96% of it weights".
   - Put the same numbers in the figure's `aria-label`.
   - A reader who scans only the heads and the sentences still gets the argument.
10. **A colour means one thing everywhere.**
    - Fix one palette per series for its kinds of data (for AI infra: weights, activations, KV cache, gradients, optimizer state, communication, waiting, error).
    - Use those same colours for the same words in the text.
    - Red means error or loss only. Grey means "not the point".
    - Use saturated colour only on small, important areas.
    - Encode format or state twice, with a label or texture as well as a colour.
    - With a fixed vocabulary, later figures need no legend. Thinking Machines' eleven kernel diagrams carry almost no text for this reason.
11. **Each control answers one question.**
    - Use 1–3 controls per figure.
    - **Discrete design choices get a two-state toggle**, with both states drawn side by side when the point is the difference.
    - **A slider is for a continuous quantity whose curve shape is the point.** Put it under the figure, give it detents, and let it sweep once by itself on first view.
    - No control in one figure changes another figure. Amit Patel calls that "spooky action at a distance".
    - Hints such as "drag here" disappear after the first use.
    - A choice the reader can make must be visible as a thing on the picture. Clicking the part itself beats picking from a list elsewhere.
12. **Ask for a prediction before revealing.** Before a preset runs, ask one three-choice question ("each reply will cost about 1.0 / 1.5 / 2.0 credits"). Penalty Bench makes the reader the referee before showing the verdict.
13. **Be deterministic.**
    - Use fixed seeds.
    - Tune each preset so the phenomenon the text describes really happens.
    - The same input gives the same output, so nothing flickers when a control barely moves.
14. **Never force interaction.** A reader who only reads, or only watches the one automatic play, must still get the conclusion.
15. **Respect reduced motion, and stop when no one is looking.**
    - Under `prefers-reduced-motion`, jump to the final state, show every step at once, and don't autoplay.
    - Pause when the figure leaves the screen or the tab is hidden.
    - Load a figure's script only when it comes near.
16. **Write every animation as a function of time.**
    - Draw with `frame(t)`, and expose `__seek(t)`.
    - The same code then plays the page, renders stills for review, and exports video.
    - An agent can check a figure only if it can seek to any moment.
17. **Real defaults, with sources.** A timeout, a retry budget, a scrape interval, a GPU's bandwidth: use the number engineers actually use, and cite where it comes from.

## 3. In a narrated talk

The scene rules (`scenes.md`) already say that each step changes one thing, the thing the narration names. On top of that:
- **Build, then hold.**
  - Entrances take 0.2–0.5 s, then the picture holds while the voice explains.
  - A step whose animation runs longer than its first clause pulls the eye away from the words.
- **Name the parts before the mechanism.** If a scene's process involves parts the viewer hasn't met, an earlier step shows them whole, named and to scale.
- **Compare side by side.** Put before and after in one layout, as two panels. Don't morph one into the other and back.
- **A crowd is a number.**
  - When the mechanism involves many requests, tokens or GPUs, animate one, and count the rest.
  - "200 requests a second" is a counter that ticks, not 200 dots.
- **Lively, not busy.** The author wants motion in every scene: a camera push, typed text, a count-up. That is compatible with rule 1, because these happen one after another, not at once.

## 4. Checks

Run these on every scene and every interactive figure, at desktop and phone width.

- [ ] At any moment, count the things moving on screen. More than one, other than what the words name, is a defect.
- [ ] No animated region adds more than about 2 new objects a second. Above that, aggregate.
- [ ] Every choice the reader can make is visible as a part of the picture, and every part they'd expect to change is either changeable or says why not.
- [ ] Each figure has its question, its grey conclusion line and a live result sentence with numbers.
- [ ] A reader who never touches a control gets the conclusion.
- [ ] The page has a global pause, and a running simulation pauses itself at the states the text is about.
- [ ] Comparisons are side by side.
- [ ] With reduced motion on, every figure shows its final state and nothing autoplays.
- [ ] Off screen, nothing runs.
- [ ] Every colour means what it means everywhere else in the series.
- [ ] Every default number is real and cited.
