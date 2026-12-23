type Item = {
  /** The amount the last message about this item accounted for. */
  amount: number;
  /** Saves that have not been announced yet. */
  open: number;
};

/**
 * What a message may claim while saves overlap. The lists can show a save before its message is
 * written, and a message can be due before the lists show its save, so neither the lists at the
 * press nor the lists now are the right "before". This counts each save once, in the order the
 * presses were made, and steps aside for every item the lists agree on.
 */
export function createSavedProgress() {
  let currentDay = '';
  let items = new Map<string, Item>();
  let queue: Promise<unknown> = Promise.resolve();
  let unsettled = 0;

  /**
   * Starts `run` at once, then calls `settle` after every earlier save has settled.
   * Rejects when `run` does, leaving the item as it was.
   */
  function save<R>({
    day,
    id,
    listed,
    run,
    amountAfter,
    settle,
  }: {
    /** Amounts are per local day, so a new day starts over. */
    day: string;
    id: string;
    /** The amount the lists show now. */
    listed: number;
    run: () => Promise<R>;
    amountAfter: (result: R, before: number) => number;
    /** `last` is false while later saves wait for this one, so it should not hold them up. */
    settle: (change: {
      result: R;
      before: number;
      after: number;
      last: boolean;
    }) => Promise<void> | void;
  }): Promise<void> {
    if (day !== currentDay) {
      currentDay = day;
      items = new Map();
    }
    const item = items.get(id) ?? { amount: listed, open: 0 };
    items.set(id, item);
    item.open += 1;
    unsettled += 1;
    const saving = run();
    // Reported through `turn`, which may still be waiting for an earlier save.
    saving.catch(() => undefined);
    const turn = queue
      .then(async () => {
        const result = await saving;
        const before = item.amount;
        item.amount = amountAfter(result, before);
        await settle({ result, before, after: item.amount, last: unsettled === 1 });
      })
      .finally(() => {
        item.open -= 1;
        unsettled -= 1;
      })
      .catch((error: unknown) => {
        // The save may still have landed, so only the lists can say what it left behind.
        if (item.open === 0) items.delete(id);
        throw error;
      });
    queue = turn.catch(() => undefined);
    return turn;
  }

  return {
    save,
    /** True when every save so far has been announced. */
    idle: () => unsettled === 0,
    /** The amount messages may count for an item that the lists show as `listed`. */
    amount: (id: string, listed: number) => items.get(id)?.amount ?? listed,
    /** Hands items back to the lists once both agree. */
    catchUp(listedAmount: (id: string) => number) {
      for (const [id, item] of Array.from(items)) {
        if (item.open === 0 && listedAmount(id) === item.amount) items.delete(id);
      }
    },
  };
}
