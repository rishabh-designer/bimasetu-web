# Setu UX ideas

Ideas to build later. Each one says what it is, why, and what already exists to build it from.

---

## 1. Netrabot beside the Setu™ logo

**Status:** built 17 Dec 2026 (`src/components/SidebarBot`, `src/lib/progress.ts`). Added 16 Dec 2026.

**How the open questions below were settled**
- Size: 24px, 8px left of the wordmark, centred on its line.
- Collapsed sidebar: hidden, along with the wordmark.
- Idle: first reaction after 25s of no pointer, key or scroll; then one a minute while it stays quiet.
- Moving forward: one `announceProgress('small' | 'big')` event. Wired so far: a task done (Tasks page and the
  line workspace) and a line moving to a later stage (nod); a line won (celebrate). Not yet: quote sent, payment recorded.
- Setbacks: neutral, no reaction.
- Reduced motion: no pointer-following or reactions; a pleased face holds for 3s on progress instead.

**What**
- A small Netrabot sits right next to the "Setu™" wordmark at the top of the sidebar.
- **Follows the mouse:** its eyes and head turn toward the pointer wherever it is on the page.
- **Reacts when idle:** if nobody moves or clicks for a while, it breaks into a reaction on its own (a hmm, a shrug, a curious peek, a soft smile) and then goes back to watching.
- **Positive when work moves forward:** when a click advances something, Netrabot looks pleased. Examples:
  - an opportunity moves to the next stage;
  - a task is marked done;
  - a quote is sent;
  - a payment is recorded;
  - an opportunity is won.

  Bigger moments get bigger reactions: a nod for a done task, a celebrate for a won opportunity.

**Why**
- It gives Setu™ a face, the same one as the BimaNetra brand.
- It quietly rewards progress without a toast or modal.
- The loading screen already uses Netrabot (confused, then happy), so this carries the character through the whole app.

**Already in the codebase** (`src/netrabot/`, ported from BimaNetra)
- `usePointerTarget`: makes the bot look at the pointer.
- `useNetraBotPlayer`: plays loops and one-off reactions.
- Ready-made reactions:
  - positive: `nodYes`, `softSmile`, `celebrate`, `thankYouBow`, `helloHop`, `laugh`, `winkReaction`, `sighOfRelief`;
  - idle: `hmm`, `curiousPeek`, `curiousTilt`, `shrug`, `doubleTake`, `shyLookAway`.
- The loader (`src/components/NetraLoader.tsx`) shows how to mount it in BimaSetu (React 18 `forwardRef` already handled).

**Open questions before building**
- **Size:** about 24–28px, to sit on the wordmark's line.
- **Collapsed sidebar:** does Netrabot replace the logo in the 64px rail, or hide?
- **Idle timing:** how long before an idle reaction (say 20–30s), and how often it repeats, so it never nags.
- **Moving forward:** which actions count. Wire them through one shared "progress" event, not page by page.
- **Setbacks:** should a negative outcome (lost, parked, error) get a reaction, or stay neutral?
- **Reduced motion:** with "reduce motion" on, keep it still and only change its expression.
