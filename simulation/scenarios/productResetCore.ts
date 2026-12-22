/**
 * Deterministic product-reset core workflow scenarios.
 *
 * Replaces the retired legacy Command Center V2 scenarios
 * (`command-v2-busy-worker`, `command-v2-fitness-tracker`,
 * `command-v2-habit-edge-cases`, `command-v2-returning-user`) after the
 * M1 retirement of the legacy Command Center UI ("Describe it" / `#command-input` /
 * `#ask-input`). Preserves the retained core-module persistence and returning-user
 * non-mutation invariants across the six active modules.
 */

import { defineScenario } from '../model/builders';

/**
 * Returning user on a populated TYPICAL device: opening Settings and walking
 * all six core modules + reload leaves accumulated history completely intact.
 */
export const returningUserCoreIntegrity = defineScenario({
  id: 'returning-user-core-integrity',
  personaId: 'weekend-returner',
  goal: 'Keep accumulated local history untouched while inspecting Settings and all six core modules',
  description:
    'Replaces the retained non-mutation invariant of retired command-v2-returning-user: a returning user with TYPICAL history opens Settings, visits all six core modules, and reloads without losing or mutating any persisted records.',
  risks: ['R6', 'R8'],
  fixture: 'TYPICAL',
  tags: ['product-reset', 'journey'],
  steps: [
    {
      kind: 'openSettings',
      oracles: [
        { kind: 'unchanged', sql: 'SELECT COUNT(*) AS n FROM todos WHERE deleted_at IS NULL' },
      ],
    },
    { kind: 'switchSection', tab: 'overview' },
    { kind: 'switchSection', tab: 'todos' },
    { kind: 'switchSection', tab: 'habits' },
    { kind: 'switchSection', tab: 'calories' },
    { kind: 'switchSection', tab: 'workout' },
    { kind: 'switchSection', tab: 'pomodoro' },
    {
      kind: 'reloadApp',
      oracles: [
        {
          kind: 'rows',
          sql: 'SELECT COUNT(*) AS n FROM habits WHERE deleted_at IS NULL',
          expected: [{ n: 4 }],
        },
      ],
    },
    {
      kind: 'expectOracle',
      oracle: {
        kind: 'rows',
        sql: 'SELECT COUNT(*) AS n FROM calorie_entries WHERE deleted_at IS NULL',
        expected: [{ n: 40 }],
      },
    },
    {
      kind: 'expectOracle',
      oracle: {
        kind: 'rows',
        sql: 'SELECT COUNT(*) AS n FROM pomodoro_sessions',
        expected: [{ n: 8 }],
      },
    },
    {
      kind: 'expectOracle',
      oracle: {
        kind: 'rows',
        sql: 'SELECT COUNT(*) AS n FROM workout_routines WHERE deleted_at IS NULL',
        expected: [{ n: 1 }],
      },
    },
  ],
});

/**
 * Core fitness & focus manual workflow across Habits, Nutrition, Workout, To Do,
 * and Focus — replaces the retained domain persistence coverage of retired
 * command-v2-busy-worker and command-v2-fitness-tracker.
 */
export const coreFitnessAndFocusWorkflow = defineScenario({
  id: 'core-fitness-and-focus-workflow',
  personaId: 'power-user',
  goal: 'Persist habit, nutrition, workout routine, todo completion, and focus start across reload',
  description:
    'Replaces the retained cross-module persistence arcs of retired command-v2-busy-worker and command-v2-fitness-tracker through the active six-module UI without legacy Command Center.',
  risks: ['R4', 'R6', 'R8'],
  tags: ['product-reset', 'journey'],
  steps: [
    {
      kind: 'apiLeg',
      functionName: 'createHabit',
      args: { name: 'Exercise', targetPerDay: 1 },
      oracles: [
        {
          kind: 'rows',
          sql: "SELECT COUNT(*) AS n FROM habits WHERE name = 'Exercise' AND deleted_at IS NULL",
          expected: [{ n: 1 }],
        },
      ],
    },
    {
      kind: 'tickHabit',
      name: 'Exercise',
      times: 1,
      oracles: [
        {
          kind: 'rows',
          sql: "SELECT count FROM habit_completions hc JOIN habits h ON h.id = hc.habit_id WHERE h.name = 'Exercise'",
          expected: [{ count: 1 }],
        },
      ],
    },
    {
      kind: 'logCalories',
      food: 'Chicken meal',
      calories: 600,
      mealType: 'lunch',
      oracles: [
        {
          kind: 'rows',
          sql: "SELECT food_name, calories FROM calorie_entries WHERE food_name = 'Chicken meal' AND deleted_at IS NULL",
          expected: [{ food_name: 'Chicken meal', calories: 600 }],
        },
      ],
    },
    {
      kind: 'buildRoutine',
      name: 'Gym',
      oracles: [
        {
          kind: 'rows',
          sql: "SELECT COUNT(*) AS n FROM workout_routines WHERE name = 'Gym' AND deleted_at IS NULL",
          expected: [{ n: 1 }],
        },
      ],
    },
    {
      kind: 'createTodo',
      title: 'Submit report',
      oracles: [
        {
          kind: 'rows',
          sql: "SELECT COUNT(*) AS n FROM todos WHERE title = 'Submit report' AND deleted_at IS NULL",
          expected: [{ n: 1 }],
        },
      ],
    },
    {
      kind: 'toggleTodo',
      title: 'Submit report',
      oracles: [
        {
          kind: 'rows',
          sql: "SELECT completed FROM todos WHERE title = 'Submit report' AND deleted_at IS NULL",
          expected: [{ completed: 1 }],
        },
      ],
    },
    {
      kind: 'startPomodoro',
      mode: 'focus',
      oracles: [
        {
          kind: 'rows',
          sql: 'SELECT COUNT(*) AS n FROM pomodoro_sessions WHERE ended_at IS NULL',
          expected: [{ n: 0 }],
        },
      ],
    },
    {
      kind: 'reloadApp',
      oracles: [
        {
          kind: 'rows',
          sql: "SELECT completed FROM todos WHERE title = 'Submit report' AND deleted_at IS NULL",
          expected: [{ completed: 1 }],
        },
        // The running session is recovered, neither discarded nor logged.
        {
          kind: 'rows',
          sql: "SELECT COUNT(*) AS n FROM app_meta WHERE key = 'pomodoro.studio_focus.v1'",
          expected: [{ n: 1 }],
        },
        { kind: 'unchanged', sql: 'SELECT COUNT(*) AS n FROM pomodoro_sessions' },
      ],
    },
    {
      kind: 'expectOracle',
      oracle: {
        kind: 'rows',
        sql: "SELECT count FROM habit_completions hc JOIN habits h ON h.id = hc.habit_id WHERE h.name = 'Exercise'",
        expected: [{ count: 1 }],
      },
    },
    {
      kind: 'expectOracle',
      oracle: {
        kind: 'rows',
        sql: "SELECT COUNT(*) AS n FROM calorie_entries WHERE food_name = 'Chicken meal' AND deleted_at IS NULL",
        expected: [{ n: 1 }],
      },
    },
    {
      kind: 'expectOracle',
      oracle: {
        kind: 'rows',
        sql: "SELECT COUNT(*) AS n FROM workout_routines WHERE name = 'Gym' AND deleted_at IS NULL",
        expected: [{ n: 1 }],
      },
    },
  ],
});
