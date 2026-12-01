import { useCallback, useEffect, useRef, useState } from 'react';

/** How long a "saved" message stays on the screen. */
export const NOTICE_MS = 10_000;

/**
 * A message that goes away by itself, such as "WO-0012 was updated." Setting a
 * new message (even the same words) restarts the clock; setting '' clears it.
 */
export function useTransientMessage(ms: number = NOTICE_MS): [string, (message: string) => void] {
  const [state, setState] = useState({ text: '', turn: 0 });
  const turns = useRef(0);

  useEffect(() => {
    if (!state.text) return;
    const timer = setTimeout(
      () => setState((current) => (current.turn === state.turn ? { text: '', turn: current.turn } : current)),
      ms
    );
    return () => clearTimeout(timer);
  }, [state, ms]);

  const set = useCallback((message: string) => {
    turns.current += 1;
    setState({ text: message, turn: turns.current });
  }, []);

  return [state.text, set];
}
