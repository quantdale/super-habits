import { useCallback, useRef, useState } from 'react';
import { ERROR_MESSAGE_MS, useRebootFX } from '@/reboot/rebootFxContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';

/**
 * Saves new tasks one after another while the person keeps typing. While the message about a
 * failed task shows, the next failure adds to it and a success does not cover it.
 */
export function useTaskSaves() {
  const { playSound, triggerBurst, showError } = useRebootFX();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);
  const failed = useRef<string[]>([]);
  const failedAt = useRef(0);
  const [saving, setSaving] = useState(false);

  /** Resolves to whether the task was saved. */
  const save = useCallback(
    (title: string, color: string, write: () => Promise<void>): Promise<boolean> => {
      if (waiting.current === 0 && Date.now() - failedAt.current > ERROR_MESSAGE_MS) {
        failed.current = [];
      }
      waiting.current += 1;
      setSaving(true);
      const result = queue.current.then(async () => {
        try {
          await write();
          failed.current = failed.current.filter((name) => name !== title);
          if (failed.current.length === 0) {
            playSound('pop');
            triggerBurst({ title: 'Task added', subtitle: title, color });
          }
          return true;
        } catch (err) {
          failed.current = [...failed.current.filter((name) => name !== title), title];
          failedAt.current = Date.now();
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
