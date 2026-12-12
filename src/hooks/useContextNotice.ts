import { useEffect, useState } from 'react';
import {
  currentContextNotice,
  subscribeToContextNotice,
} from '../utils/contextNotice';

/**
 * The "you are now working as …" confirmation, or "" when there is none.
 *
 * The message outlives the page that set it, so a switch that navigates still
 * has something to say on the page it lands on.
 */
export function useContextNotice(): string {
  const [message, setMessage] = useState(currentContextNotice);
  useEffect(() => subscribeToContextNotice(setMessage), []);
  return message;
}
