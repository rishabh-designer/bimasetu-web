import { useEffect, useMemo, useRef, useState } from 'react';
import {
  NetraBot,
  type NetraBotHandle,
} from '../../netrabot/components/NetraBot';
import { listenForProgress } from '../../lib/progress';
import type { SidebarBotProps } from './types';

/** After this long with no pointer or key, NetraBot does something on its own... */
const IDLE_FIRST_MS = 25_000;
/** ...and again this often while things stay quiet, so it never nags. */
const IDLE_REPEAT_MS = 60_000;
/** With reduced motion, how long the pleased face holds before it goes back to resting. */
const STILL_CHEER_MS = 3_000;

const IDLE_MOVES = ['hmm', 'curiousPeek', 'curiousTilt', 'shrug', 'softSmile'];
const HOVER_MOVES = ['softSmile', 'curiousTilt'];
const CLICK_MOVES = ['celebrate', 'nodYes', 'curiousPeek', 'shrug', 'hmm', 'curiousTilt', 'softSmile', 'oops'];
const SMALL_WIN = 'nodYes';
const BIG_WIN = 'celebrate';

/**
 * SidebarBot: the NetraBot beside the Setu™ wordmark (setu-ux-ideas.md, idea 1). It watches the
 * pointer, breaks into a small reaction when nobody has moved for a while, nods when work moves
 * forward and celebrates a big win (see lib/progress). With reduced motion it stays still and only
 * changes its face.
 * Usage: <SidebarBot size={24} />
 */
export default function SidebarBot({ size = 24 }: SidebarBotProps) {
  const bot = useRef<NetraBotHandle>(null);
  const hoverCooldown = useRef(false);
  const [stillCheer, setStillCheer] = useState(false);
  const reducedMotion = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  // idle: the first reaction after 25s of quiet, then one a minute until someone moves
  useEffect(() => {
    if (reducedMotion) return;
    let turn = 0;
    let timer = 0;
    const play = () => {
      bot.current?.react(IDLE_MOVES[turn++ % IDLE_MOVES.length]);
      timer = window.setTimeout(play, IDLE_REPEAT_MS);
    };
    const restart = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(play, IDLE_FIRST_MS);
    };
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const;
    events.forEach((e) =>
      window.addEventListener(e, restart, { passive: true }),
    );
    restart();
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, restart));
    };
  }, [reducedMotion]);

  // work moved forward: a nod, or a celebration for a big one
  useEffect(
    () =>
      listenForProgress((size) => {
        if (!reducedMotion) {
          bot.current?.react(size === 'big' ? BIG_WIN : SMALL_WIN);
          return;
        }
        setStillCheer(true);
        window.setTimeout(() => setStillCheer(false), STILL_CHEER_MS);
      }),
    [reducedMotion],
  );

  const handleHover = () => {
    if (reducedMotion || hoverCooldown.current) return;
    hoverCooldown.current = true;
    bot.current?.react(HOVER_MOVES[Math.floor(Math.random() * HOVER_MOVES.length)]);
    window.setTimeout(() => { hoverCooldown.current = false; }, 2000);
  };

  const handleClick = () => {
    if (reducedMotion) return;
    const pick = CLICK_MOVES[Math.floor(Math.random() * CLICK_MOVES.length)];
    bot.current?.react(pick);
  };

  return (
    <span
      onMouseEnter={handleHover}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleClick(); }}
      style={{ cursor: 'pointer', display: 'contents' }}
      aria-label="Animate Setu"
    >
      <NetraBot
        ref={bot}
        size={size}
        state="idle"
        expression={stillCheer ? 'happyFront' : undefined}
        follow={reducedMotion ? 'off' : 'page'}
        effects={false}
      />
    </span>
  );
}
