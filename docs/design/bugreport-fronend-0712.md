I'll look through the Userly "Product impact" page in your current tab, then write up a review and an animation plan.

## The page as it stands

**Features.** The page has three parts. First, an eight-step **Trace** that runs from intent through assumptions, research plan, evidence, decision, engineering change and where it lands, to measured outcome. Each step shows a status badge and one call to action. Second, a five-stage **Engineering delivery** strip. Third, a **Close the loop** panel. There's also a single "Trace" tab with a hint that "Change propagation" unlocks later.

**What works**
- The honesty about what's known is the page's best feature. It separates association from cause, uses "Unsupported: no source," and keeps old versions instead of overwriting them. That gives the product a point of view.
- The amber dashed line under Evidence is the strongest visual idea on the page. It shows that everything after that point rests on nothing.
- The styling is consistent and the fonts suit the subject (Charter headings, system sans body). The colours are already tokenised: accent, hold (amber), ok, danger.
- Motion groundwork is already in the code. There are 12 keyframes, an `--ease-out` token, and a global reduced-motion rule. `next-glow`, `emerge` and `dot-wake` are written but not used on this view.

**What to fix before adding motion.** Animation will make these problems more visible, not less.
1. **Nothing says "start here."** Seven of eight cards look the same ("Not there yet," dashed border, same weight). The first step should be clearly marked as next and the rest should be quieter.
2. **The status wording drifts.** I count five phrasings: "Not there yet," "Not yet," "Not recorded," "Not measured," and "Unsupported: no source." Underneath there are only about three states: pending, blocked by a missing source, and integration not connected. Amber is currently used for both "blocked" and "not connected." Settle on a fixed set of `data-status` values first, because the animation work below depends on them.
3. **The broken-evidence line stops too early.** It's dashed from Evidence to Product decision, then goes back to solid grey. The copy says nothing after Evidence can rest on evidence yet, so the line should stay in the "unsupported" style all the way down.
4. **Content is repeated.** The delivery strip repeats the Engineering change and Measured outcome steps. "No delivery tracker is connected" appears twice, and the analytics message appears in two places. Fold the strip into the Engineering change step as a section that expands (a `.lifecycle-panel` with `expand-in` already exists).
5. **Calls to action ignore dependencies.** Steps 1 and 2 both say "Open the brief." "Open the decision memo" is a live link even though the card says it needs the protocol first. And in an empty workspace, "Plan what to revisit" is the most prominent button on the page.
6. **The page is long for its content.** It's about 1,870px tall, mostly empty cards around 120px each. Pending steps could collapse to one-line rows, with only the next step open.
7. **The lone "Trace" tab looks like a button.** Show "Change propagation" next to it as a locked tab, so the hint has something to point at.

## Motion plan

The page's subject is support flowing along a chain, so the motion should show that flow. It should stay calm, which fits a product about careful reasoning. Use transform and opacity only, with durations between 120 and 600ms.

**0. Tokens.** Add `--dur-1: 120ms`, `--dur-2: 240ms`, `--dur-3: 480ms`, an `--ease-in-out`, and a gentle spring written with `linear()`. Drive everything from `data-status` on `.trace-link`, with values `done | next | pending | blocked | unsupported`.

**1. Entrance (first visit per session only)**
- The spine draws downward from the top over about 600ms (`scaleY` from the top, or `stroke-dashoffset` if it becomes an SVG).
- Each node uses `dot-wake` as the line reaches it, staggered about 40ms apart. Cards use `rise-in` on the same stagger.
- The next step finishes with `next-glow`, once. The keyframe is already written for `.map-node[data-status="next"]`.

**2. Hover to show what a step rests on.** This turns "Each link says what supports it" into something you can see. Hovering or focusing any card fills the spine above it in accent colour, up to the first gap. If the chain above includes the Evidence gap, the gap gets one amber pulse. Do the same for keyboard focus. Sketch:

```css
.trace-link { --lit: 0; }
.trace:has(.trace-link:is(:hover,:focus-within)) .trace-link { --lit: 0; }
/* JS sets data-upstream on each link above the hovered one */
.trace-link[data-upstream] .spine-seg {
  transform: scaleY(1); background: var(--accent);
  transition: transform var(--dur-2) var(--ease-out);
  transition-delay: calc(var(--depth) * 30ms);
}
.trace-link[data-status="unsupported"][data-upstream] .node {
  animation: next-glow 900ms var(--ease-out) 1;  /* recoloured to --hold */
}
```

**3. Collapse and expand.** Pending steps collapse to a single row. Opening one animates its height with `grid-template-rows: 0fr → 1fr`, or `interpolate-size: allow-keywords` where the browser supports it, with the content using `expand-in`. Opening one closes the previous one.

**4. Status changes (the main effect).** When a step completes, for example after the user returns from Studio with a framed brief:
- Wrap the state update in `document.startViewTransition(() => flushSync(update))` so the badge and card change smoothly.
- The node fills with a slight overshoot.
- A small pulse travels down the spine segment to the next node, which then gets `next-glow`.
- New facts on the card use the existing `emerge`.
- Give badges a fixed minimum width so the layout doesn't jump when the text changes.

**5. Delivery stepper (once it's inside Engineering change).** A single indicator pill slides to the current stage. Use a shared view-transition name, or Motion's `layoutId` if you add that library. The connectors between stages fill as the pill passes.

**6. Close the loop.** When "Plan what to revisit" is used, draw a path from Measured outcome back up to Research plan. That shows research reopening. The previous version of each affected card stays as a faded copy stacked behind the new one, which makes "earlier versions are kept" visible.

**7. Scroll and small details**
- A spine fill linked to scroll position, using `animation-timeline: view()`, with IntersectionObserver as a fallback.
- Link underlines grow from the left.
- Badges get a tooltip (`tip-in`) that explains what would support the step.
- Switching between the Trace and Change propagation tabs uses `view-in`.

**8. Reduced motion.** The current blanket rule forces durations to 0.01ms, which is safe because animations land in their final state. Two improvements: keep plain opacity fades, and swap the travelling pulse for a direct colour change, so the cause-and-effect still reads.

**Libraries.** Stick to CSS and the View Transitions API, which cover almost all of this. Add Motion only if the stepper and collapse animations become awkward in React.

**Suggested order:** fix items 1–4 above, then entrance and hover, then collapse/expand, then status changes with View Transitions, then the stepper, then close-the-loop and scroll polish.

One limit on all this: I only looked at the empty workspace and didn't click through any links. I haven't seen how a filled-in trace or the Change propagation view looks. Your local server isn't reachable from my workspace, but I can build a standalone prototype of the spine, the hover highlight and the status change for you to try first.
