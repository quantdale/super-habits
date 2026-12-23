import { useState } from 'react';

/**
 * Key for a `Modal`, changed each time it opens. On web, dialogs stack in the
 * order they mounted, not the order they opened, so a long-mounted one would
 * open behind a dialog that is already on screen. A new mount puts it on top.
 */
export function useOpenKey(visible: boolean): number {
  const [state, setState] = useState({ visible, key: 0 });
  if (state.visible === visible) return state.key;
  const next = { visible, key: visible ? state.key + 1 : state.key };
  setState(next);
  return next.key;
}
