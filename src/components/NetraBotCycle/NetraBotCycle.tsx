import clsx from 'clsx';
import { useEffect, useMemo, useState } from 'react';
import { useInView } from '../../hooks/useInView';
import { NetraBot } from '../../netrabot/components/NetraBot';
import { getNetraBotDefinition } from '../../netrabot/lib/api/netrabot';
import { layoutTimeline } from '../../netrabot/lib/netrabot/timeline';

/** Waiting, then Searching: NetraBot's own loops, as BimaNetra names them. */
const DEFAULT_STATES = ['waiting', 'searching'];
/** If a state isn't in NetraBot's definition, move on after this long. */
const FALLBACK_LAP_MS = 3000;
/** Start the bot a little before it scrolls into view. */
const VIEW_MARGIN = '64px';

/* How long one lap of each animation takes, read from NetraBot's definition once for the whole page. */
let lapsRequest: Promise<Record<string, number>> | null = null;
const loadLaps = () =>
  (lapsRequest ??= getNetraBotDefinition().then((definition) =>
    Object.fromEntries(
      Object.entries(definition.animations).map(([key, animation]) => [
        key,
        layoutTimeline(animation).total,
      ]),
    ),
  ));

/**
 * NetraBotCycle: NetraBot playing loop animations in turn, one full lap of each, round and round (by default
 * Waiting, then Searching). It runs only while on screen, so a page of them costs nothing unseen, and for
 * people who prefer reduced motion it holds the first one still.
 * Usage: <NetraBotCycle states={['waiting', 'searching']} size={24} />
 */
export interface NetraBotCycleProps {
  /** NetraBot loop animations to play in turn */
  states?: string[];
  /** the bot's square size, px */
  size?: number;
  /** spacing around the bot, e.g. "mb-2" */
  className?: string;
  /** accessible name; omit when text beside the bot already says what's happening */
  label?: string;
}

export default function NetraBotCycle({
  states = DEFAULT_STATES,
  size = 24,
  className,
  label,
}: NetraBotCycleProps) {
  const [box, inView] = useInView<HTMLSpanElement>(VIEW_MARGIN);
  const [laps, setLaps] = useState<Record<string, number> | null>(null);
  const [turn, setTurn] = useState(0);
  const reducedMotion = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );
  const list = states.length ? states : DEFAULT_STATES;
  const state = list[turn % list.length];
  const cycles = list.length > 1 && !reducedMotion;

  useEffect(() => {
    let live = true;
    loadLaps().then((loaded) => live && setLaps(loaded));
    return () => {
      live = false;
    };
  }, []);

  // after one lap of this animation, move to the next
  useEffect(() => {
    if (!inView || !laps || !cycles) return;
    const timer = window.setTimeout(
      () => setTurn((t) => t + 1),
      laps[state] ?? FALLBACK_LAP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [inView, laps, cycles, state, turn]);

  return (
    <span
      ref={box}
      className={clsx('inline-flex shrink-0', className)}
      style={{ width: size, height: size }}
      data-state={state}
    >
      {inView && <NetraBot state={state} size={size} label={label} />}
    </span>
  );
}
