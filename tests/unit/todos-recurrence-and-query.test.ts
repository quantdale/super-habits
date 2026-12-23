import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTodoListQuery,
  buildTodoRowMeta,
  dedupeActiveDailyRecurringTodos,
  findMissingRecurrenceIds,
  groupTodosByDueWindow,
  shouldAwardTodoFastPath,
} from '@/features/todos/todos.domain';

describe('features/todos/todos.domain recurrence coverage and deduplication', () => {
  it('covers daily series via dated rows, pending undated rows, same-day completed undated rows, and explicit deletions', () => {
    const todayKey = '2026-04-10';
    const localNoonToday = new Date(2026, 3, 10, 12, 0, 0).toISOString();
    const localNoonYesterday = new Date(2026, 3, 9, 12, 0, 0).toISOString();

    const missing = findMissingRecurrenceIds(
      [
        // Series A: covered by today's dated row
        {
          recurrence_id: 'rec_a',
          recurrence: 'daily',
          due_date: todayKey,
          completed: 0,
          deleted_at: null,
        },
        // Series B: covered by pending undated row (never duplicates across rollovers)
        {
          recurrence_id: 'rec_b',
          recurrence: 'daily',
          due_date: null,
          completed: 0,
          deleted_at: null,
        },
        // Series C: completed undated row handled TODAY covers today
        {
          recurrence_id: 'rec_c',
          recurrence: 'daily',
          due_date: null,
          completed: 1,
          completed_at: localNoonToday,
          deleted_at: null,
        },
        // Series D: completed undated row handled YESTERDAY must spawn today
        {
          recurrence_id: 'rec_d',
          recurrence: 'daily',
          due_date: null,
          completed: 1,
          completed_at: localNoonYesterday,
          deleted_at: null,
        },
        // Series E: explicitly user-deleted today (recurrence_touched=1) covers today
        {
          recurrence_id: 'rec_e',
          recurrence: 'daily',
          due_date: todayKey,
          completed: 0,
          deleted_at: localNoonToday,
          recurrence_touched: 1,
        },
        // Series F: automatic undo retraction (recurrence_touched=0) does NOT cover today
        {
          recurrence_id: 'rec_f',
          recurrence: 'daily',
          due_date: todayKey,
          completed: 0,
          deleted_at: localNoonToday,
          recurrence_touched: 0,
        },
      ],
      todayKey,
    );

    assert.deepEqual(missing.sort(), ['rec_d', 'rec_f']);
  });

  it('deduplicates open daily recurring copies to the single latest due_date / created_at while preserving completed & non-recurring rows', () => {
    const rows = [
      {
        id: 't1',
        completed: 0 as const,
        recurrence: 'daily',
        recurrence_id: 'rec_1',
        due_date: '2026-04-08',
        created_at: '2026-04-08T08:00:00Z',
      },
      {
        id: 't2',
        completed: 0 as const,
        recurrence: 'daily',
        recurrence_id: 'rec_1',
        due_date: '2026-04-10',
        created_at: '2026-04-10T08:00:00Z',
      },
      {
        id: 't3',
        completed: 0 as const,
        recurrence: 'daily',
        recurrence_id: 'rec_1',
        due_date: '2026-04-10',
        created_at: '2026-04-10T09:00:00Z',
      },
      {
        id: 't4',
        completed: 1 as const,
        recurrence: 'daily',
        recurrence_id: 'rec_1',
        due_date: '2026-04-07',
        created_at: '2026-04-07T08:00:00Z',
      },
      {
        id: 't5',
        completed: 0 as const,
        recurrence: null,
        recurrence_id: null,
        due_date: '2026-04-09',
        created_at: '2026-04-09T08:00:00Z',
      },
    ];

    const deduped = dedupeActiveDailyRecurringTodos(rows);
    assert.deepEqual(
      deduped.map((r) => r.id),
      ['t3', 't4', 't5'],
    );
  });
});

describe('features/todos/todos.domain query pipeline, grouping, and fast-path guard', () => {
  const sample = [
    {
      id: 'overdue',
      title: 'Pay electric bill',
      notes: 'utility portal',
      due_date: '2026-04-09',
      priority: 'normal' as const,
      project_id: 'proj_1',
      goal_id: null,
      sort_order: 2,
      created_at: '2026-04-01T00:00:00Z',
    },
    {
      id: 'today_urgent',
      title: 'Deploy release',
      notes: null,
      due_date: '2026-04-10',
      priority: 'urgent' as const,
      project_id: 'proj_1',
      goal_id: 'goal_1',
      sort_order: 1,
      created_at: '2026-04-05T00:00:00Z',
    },
    {
      id: 'week_end',
      title: 'Dentist appointment',
      notes: 'Bring bill receipt',
      due_date: '2026-04-16',
      priority: 'low' as const,
      project_id: null,
      goal_id: null,
      sort_order: 3,
      created_at: '2026-04-03T00:00:00Z',
    },
    {
      id: 'later',
      title: 'Renew passport',
      notes: null,
      due_date: '2026-04-17',
      priority: 'normal' as const,
      project_id: null,
      goal_id: null,
      sort_order: 4,
      created_at: '2026-04-04T00:00:00Z',
    },
    {
      id: 'undated',
      title: 'Organize bookshelf',
      notes: null,
      due_date: null,
      priority: 'urgent' as const,
      project_id: null,
      goal_id: null,
      sort_order: 0,
      created_at: '2026-04-06T00:00:00Z',
    },
  ];

  it('filters due windows, searches title+notes, and sorts by priority with undated last', () => {
    const todayKey = '2026-04-10';
    assert.deepEqual(
      applyTodoListQuery(sample, { dueWindow: 'week', todayKey }).map((t) => t.id),
      ['today_urgent', 'week_end'],
    );
    assert.deepEqual(
      applyTodoListQuery(sample, { dueWindow: 'later', todayKey }).map((t) => t.id),
      ['later'],
    );
    assert.deepEqual(
      applyTodoListQuery(sample, { search: 'BILL', todayKey }).map((t) => t.id),
      ['overdue', 'week_end'],
    );
    assert.deepEqual(
      applyTodoListQuery(sample, { sort: 'priority', todayKey }).map((t) => t.id),
      ['today_urgent', 'undated', 'overdue', 'later', 'week_end'],
    );
  });

  it('partitions todos into overdue/today/upcoming/noDue and orders row metadata cleanly', () => {
    const groups = groupTodosByDueWindow(sample, '2026-04-10');
    assert.deepEqual(
      groups.overdue.map((t) => t.id),
      ['overdue'],
    );
    assert.deepEqual(
      groups.today.map((t) => t.id),
      ['today_urgent'],
    );
    assert.deepEqual(
      groups.upcoming.map((t) => t.id),
      ['week_end', 'later'],
    );
    assert.deepEqual(
      groups.noDue.map((t) => t.id),
      ['undated'],
    );

    assert.deepEqual(
      buildTodoRowMeta({ due_date: null, priority: 'normal', recurrence: null }, '2026-04-10'),
      [],
    );
    const meta = buildTodoRowMeta(
      { due_date: '2026-04-09', priority: 'urgent', recurrence: 'daily' },
      '2026-04-10',
      { projectName: 'Launch' },
    );
    assert.deepEqual(
      meta.map((item) => item.key),
      ['due', 'priority', 'project', 'recurrence'],
    );
    assert.equal(meta[0].tone, 'danger');
  });

  it('guards gamification fast-path against un-completions and midnight straddle', () => {
    assert.equal(shouldAwardTodoFastPath(1, '2026-04-10', '2026-04-10'), true);
    assert.equal(shouldAwardTodoFastPath(0, '2026-04-10', '2026-04-10'), false);
    assert.equal(shouldAwardTodoFastPath(1, '2026-04-09', '2026-04-10'), false);
  });
});
