/**
 * Pure FIFO sequential async queue used by QuickAddKcal (RA-WRK-09) so rapid
 * consecutive preset taps commit in order without dropping taps or stalling on
 * an individual failure.
 */
export function createSequentialQueue() {
  let chain: Promise<void> = Promise.resolve();
  let pending = 0;

  return {
    enqueue(
      task: () => Promise<void>,
      callbacks?: {
        onPendingChange?: (pendingCount: number) => void;
        onError?: (error: unknown) => void;
      },
    ): Promise<void> {
      pending += 1;
      callbacks?.onPendingChange?.(pending);

      const run = chain.then(async () => {
        try {
          await task();
        } catch (error) {
          callbacks?.onError?.(error);
        } finally {
          pending = Math.max(0, pending - 1);
          callbacks?.onPendingChange?.(pending);
        }
      });

      chain = run;
      return run;
    },
    getPendingCount(): number {
      return pending;
    },
  };
}
