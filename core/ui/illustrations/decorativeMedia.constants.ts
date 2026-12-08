export type DecorativeIllustrationSlug =
  | 'today-ready'
  | 'todo-clear'
  | 'habit-streak'
  | 'focus-calm'
  | 'workout-empty'
  | 'nutrition-bowl'
  | 'streak-flame'
  | 'level-up';

export type DecorativeIllustrationMeta = {
  slug: DecorativeIllustrationSlug;
  uri: string;
  alt: string;
};

export const DECORATIVE_ILLUSTRATIONS: Readonly<
  Record<DecorativeIllustrationSlug, DecorativeIllustrationMeta>
> = {
  'today-ready': {
    slug: 'today-ready',
    uri: '/media/illustrations/today-ready.webp',
    alt: 'Sunlit morning checklist illustration',
  },
  'todo-clear': {
    slug: 'todo-clear',
    uri: '/media/illustrations/todo-clear.webp',
    alt: 'Completed task clipboard illustration',
  },
  'habit-streak': {
    slug: 'habit-streak',
    uri: '/media/illustrations/habit-streak.webp',
    alt: 'Growing habit sprout illustration',
  },
  'focus-calm': {
    slug: 'focus-calm',
    uri: '/media/illustrations/focus-calm.webp',
    alt: 'Calm focus hourglass and tea illustration',
  },
  'workout-empty': {
    slug: 'workout-empty',
    uri: '/media/illustrations/workout-empty.webp',
    alt: 'Dumbbells and exercise mat illustration',
  },
  'nutrition-bowl': {
    slug: 'nutrition-bowl',
    uri: '/media/illustrations/nutrition-bowl.webp',
    alt: 'Balanced healthy meal bowl illustration',
  },
  'streak-flame': {
    slug: 'streak-flame',
    uri: '/media/illustrations/streak-flame.webp',
    alt: 'Streak flame badge illustration',
  },
  'level-up': {
    slug: 'level-up',
    uri: '/media/illustrations/level-up.webp',
    alt: 'Level-up golden trophy illustration',
  },
};
