import { useEffect, useRef } from 'react';
import { NetraBot, type NetraBotHandle } from '../../netrabot/components/NetraBot';

export type NetrabotState =
  | 'idle'
  | 'curious'      // email field focused / typing → listening loop
  | 'happy'        // valid known email → nodYes reaction
  | 'confused'     // invalid email after blur → confusedTilt reaction
  | 'asleep'       // password typing → asleep expression
  | 'peek'         // password revealed → sleepy expression
  | 'googleHover'  // hover over Google button → nodYes reaction
  | 'celebrate';   // sign-in clicked → celebrate reaction

function loopFor(s: NetrabotState): string {
  if (s === 'curious') return 'listening';
  if (s === 'happy' || s === 'googleHover') return 'happyIdle';
  return 'idle';
}

interface Props {
  state: NetrabotState;
}

export default function Netrabot({ state }: Props) {
  const bot = useRef<NetraBotHandle>(null);
  const prev = useRef<NetrabotState>('idle');

  useEffect(() => {
    const from = prev.current;
    prev.current = state;
    if (from === state) return;

    if (state === 'celebrate') bot.current?.react('celebrate');
    else if (state === 'happy') bot.current?.react('nodYes');
    else if (state === 'confused') bot.current?.react('confusedTilt');
    else if (state === 'googleHover') bot.current?.react('nodYes');
  }, [state]);

  const expression =
    state === 'asleep' ? 'asleep' :
    state === 'peek'   ? 'shy' :
    undefined;

  return (
    <NetraBot
      ref={bot}
      state={loopFor(state)}
      expression={expression}
      follow={state === 'asleep' ? 'off' : 'page'}
      visible
      enter="blurRise"
      size={120}
    />
  );
}
