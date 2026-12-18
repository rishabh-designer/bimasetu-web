import { useEffect, useRef, useState } from 'react';
import { NetraBot, type NetraBotHandle } from '../netrabot/components/NetraBot';

/** How Netrabot appears: one of these, picked at random each load. */
const ENTERS = ['peekUp', 'wakeUp'] as const;
/** How it leaves once the page is ready: one of these, picked at random. */
const EXITS = ['ditherOut', 'blurAway'] as const;
/** The faces it cycles through while the page loads, in random order (never the same one twice in a row). */
const MOODS = [
  'thinking',
  'thinkingAway',
  'confused',
  'sceptical',
  'listening',
  'scared',
  'surprised',
] as const;

/** How long each waiting face is held before the next. */
const MOOD_MS = 1100;
/** Netrabot's "Nod yes" reaction runs about 1s. */
const NOD_MS = 1000;
/** As Netrabot starts to leave, the grey canvas (with the bar and caption) fades to show the page underneath. */
const FADE_MS = 350;
/** If the exit never reports back, hand over to the page anyway after this long. */
const EXIT_SAFETY_MS = 1500;

const pick = <T,>(list: readonly T[]) =>
  list[Math.floor(Math.random() * list.length)];

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type Phase = 'entering' | 'waiting' | 'nodding' | 'leaving' | 'fading';

/**
 * The start-up screen, with BimaNetra's Netrabot instead of a plain "Loading…".
 * 1. It appears with Peek up or Wake up (random).
 * 2. While the page loads it moves between thinking-type faces at random.
 * 3. Once `ready` (and it has shown at least one face) it nods yes, then leaves with Dither out or
 *    Blur away (random). The page arrives as it starts to leave, not after: `onReveal` fires, and the
 *    grey canvas, bar and caption fade while Netrabot is still dissolving over the page. `onDone`
 *    fires once it has gone.
 * With reduced motion it skips the entrance and exit and holds the Thinking face, then the whole screen fades.
 * Usage: {splash && <NetraLoader ready={!loading} onReveal={playEntrance} onDone={() => setSplash(false)} />}
 */
export interface NetraLoaderProps {
  /** the app has what it needs: Netrabot nods yes, then leaves */
  ready: boolean;
  /** Netrabot has started to leave and the page now shows through: play the page's entrance here */
  onReveal?: () => void;
  /** Netrabot has gone: unmount the loader */
  onDone: () => void;
}

export default function NetraLoader({
  ready,
  onReveal,
  onDone,
}: NetraLoaderProps) {
  const still = useRef(reducedMotion()).current;
  const [enter] = useState(() => pick(ENTERS));
  const [exit] = useState(() => pick(EXITS));
  const [phase, setPhase] = useState<Phase>(still ? 'waiting' : 'entering');
  const [mood, setMood] = useState<string>(() =>
    still ? 'thinking' : pick(MOODS),
  );
  const [moodsShown, setMoodsShown] = useState(0);
  const bot = useRef<NetraBotHandle>(null);

  // waiting: a new random face every MOOD_MS, never repeating the last one
  useEffect(() => {
    if (phase !== 'waiting' || still) return;
    const t = setInterval(() => {
      setMood((m) => pick(MOODS.filter((x) => x !== m)));
      setMoodsShown((n) => n + 1);
    }, MOOD_MS);
    return () => clearInterval(t);
  }, [phase, still]);

  // ready and at least one face shown: nod yes, then leave
  useEffect(() => {
    if (!ready || phase !== 'waiting') return;
    if (still) {
      setPhase('fading');
      return;
    }
    if (moodsShown < 1) return;
    setPhase('nodding');
  }, [ready, phase, moodsShown, still, onDone]);

  // nodding: drop the held face, nod yes, then leave
  useEffect(() => {
    if (phase !== 'nodding') return;
    const nod = setTimeout(() => bot.current?.react('nodYes'), 60);
    const go = setTimeout(() => setPhase('leaving'), 60 + NOD_MS);
    return () => {
      clearTimeout(nod);
      clearTimeout(go);
    };
  }, [phase]);

  // leaving: the exit plays (dither or blur) while the page already shows through; hand over once
  // Netrabot reports it has gone (onExited), or after a safety wait
  useEffect(() => {
    if (phase !== 'leaving') return;
    const t = setTimeout(onDone, EXIT_SAFETY_MS);
    return () => clearTimeout(t);
  }, [phase, onDone]);

  // fading (reduced motion only): the whole screen fades out, then hand over to the page
  useEffect(() => {
    if (phase !== 'fading') return;
    const t = setTimeout(onDone, FADE_MS);
    return () => clearTimeout(t);
  }, [phase, onDone]);

  const waiting = phase === 'entering' || phase === 'waiting';
  // from the moment Netrabot starts to leave, the page shows through and takes the clicks
  const revealing = phase === 'leaving' || phase === 'fading';

  useEffect(() => {
    if (revealing) onReveal?.();
  }, [revealing, onReveal]);

  const fade = {
    opacity: revealing ? 0 : 1,
    transitionDuration: `${FADE_MS}ms`,
  };
  // with motion, the canvas, bar and caption fade while Netrabot dissolves over the page;
  // under reduced motion there is no dissolve, so the whole screen, Netrabot included, fades instead
  const partFade = still ? undefined : fade;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={waiting}
      className="fixed inset-0 z-[2000] flex flex-col items-center justify-center gap-4 transition-opacity ease-out"
      style={{
        ...(still ? fade : null),
        pointerEvents: revealing ? 'none' : undefined,
      }}
    >
      {/* the grey canvas that covers the page while it loads */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-side-canvas transition-opacity ease-out"
        style={partFade}
      />
      <NetraBot
        ref={bot}
        size={120}
        state="idle"
        // the waiting face is held only while waiting; entering and nodding run on their own animations
        expression={phase === 'waiting' ? mood : undefined}
        visible={still ? undefined : !revealing}
        enter={enter}
        exit={exit}
        onEntered={() => setPhase((p) => (p === 'entering' ? 'waiting' : p))}
        onExited={onDone}
        label={waiting ? 'Loading' : 'Ready'}
      />
      {/* the loading bar: a Primary-500 bar slides across a Primary-Subtle track; once ready it fills */}
      <div
        aria-hidden
        className="h-1 w-[120px] overflow-hidden rounded-full bg-side-track transition-opacity ease-out"
        style={partFade}
      >
        <div
          className={`netra-loader-bar h-full rounded-full bg-primary-500 ${waiting ? '' : 'is-done'}`}
        />
      </div>
      <span
        className="text-sm font-medium text-side-muted transition-opacity ease-out"
        style={partFade}
      >
        {waiting ? 'Getting things ready…' : 'All set'}
      </span>
    </div>
  );
}
