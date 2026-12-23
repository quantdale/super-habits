import { useCallback, useRef, useState } from 'react';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';

/**
 * Saves new tasks one after another while the person keeps typing. The message names every task
 * of the run that was not saved, and a later success does not cover it.
 */
export function useTaskSaves() {
  const { playSound, triggerBurst, showError } = useRebootFX();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);
  const failed = useRef<string[]>([]);
  const [saving, setSaving] = useState(false);

  /** Resolves to whether the task was saved. */
  const save = useCallback(
    (title: string, color: string, write: () => Promise<void>): Promise<boolean> => {
      if (waiting.current === 0) failed.current = [];
      waiting.current += 1;
      setSaving(true);
      const result = queue.current.then(async () => {
        try {
          await write();
          if (failed.current.length === 0) {
            playSound('pop');
            triggerBurst({ title: 'Task added', subtitle: title, color });
          }
          return true;
        } catch (err) {
          failed.current.push(title);
          showError(
            `Not saved: ${failed.current.map((name) => `"${name}"`).join(', ')}`,
            getSaveFailureMessage(err, 'Please try again.'),
          );
          return false;
        } finally {
          waiting.current -= 1;
          setSaving(waiting.current > 0);
        }
      });
      queue.current = result;
      return result;
    },
    [playSound, showError, triggerBurst],
  );

  return { save, saving };
}
