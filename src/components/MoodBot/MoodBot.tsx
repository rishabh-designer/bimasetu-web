import clsx from 'clsx';
import { useEffect, useMemo, useRef } from 'react';
import {
  NetraBot,
  type NetraBotHandle,
} from '../../netrabot/components/NetraBot';
import type { MoodBotProps } from './types';

/**
 * MoodBot: a small NetraBot in a square, sized to match whatever sits beside it (the bot is 7/8 of the
 * square). It holds a face, watches the pointer, and each time `cheerKey` changes to a new
 * value it nods and switches to the cheerful face; back to null, it returns to the resting face. For
 * people who prefer reduced motion it skips the nod and doesn't follow the pointer.
 * Usage: <MoodBot size={47} cheerKey={hoveredId} /> next to a title block 47px tall.
 */
export default function MoodBot({
  restFace = 'worried',
  cheerFace = 'happyFront',
  cheerKey = null,
  cheerMove = 'nodYes',
  size = 32,
  className,
  label,
}: MoodBotProps) {
  const bot = useRef<NetraBotHandle>(null);
  const reducedMotion = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  // a nod for each new thing the pointer lands on
  useEffect(() => {
    if (cheerKey != null && !reducedMotion) bot.current?.react(cheerMove);
  }, [cheerKey, cheerMove, reducedMotion]);

  return (
    <span
      className={clsx('grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <NetraBot
        ref={bot}
        size="87.5%"
        expression={cheerKey != null ? cheerFace : restFace}
        follow={reducedMotion ? 'off' : 'page'}
        label={label}
      />
    </span>
  );
}
