import { useState } from 'react';

export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The routine being written. It outlives the dialog, so closing it by mistake loses nothing. */
export function useRoutineDraft() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [exercises, setExercises] = useState<string[]>([]);
  const add = (names: readonly string[]) =>
    setExercises((list) =>
      names.reduce(
        (all, item) =>
          item.trim() && !all.some((other) => sameName(other, item)) ? [...all, item.trim()] : all,
        list,
      ),
    );
  return {
    open,
    setOpen,
    name,
    setName,
    description,
    setDescription,
    exercises,
    add,
    remove: (item: string) => setExercises((list) => list.filter((other) => other !== item)),
    clear: () => {
      setName('');
      setDescription('');
      setExercises([]);
    },
  };
}

export type RoutineDraft = ReturnType<typeof useRoutineDraft>;
