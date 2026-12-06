// Agent A scratch benchmark: replicates SyncEngine.hydrate()'s per-record
// replaceOrAppend() (core/sync/sync.engine.ts:256-270) to measure the cost of
// loading N distinct outbox rows at startup. Reads no repo files, writes nothing.
function dedupeKey(record) {
  return `${record.entity}:${record.id}`;
}
function bench(n) {
  const queue = [];
  const revisions = new Map();
  const outbox = [];
  const entities = ['habit_completions', 'calorie_entries', 'pomodoro_sessions', 'todos', 'workout_session_sets'];
  for (let i = 0; i < n; i++) {
    outbox.push({ entity: entities[i % entities.length], id: `x_${1733000000000 + i}_abcdefgh`, updatedAt: '2026-12-06T00:00:00.000Z', operation: 'create', ownerUserId: null, revision: i + 1 });
  }
  const t0 = performance.now();
  let nextRevision = 0;
  for (const record of outbox) {
    const revision = record.revision ?? ++nextRevision;
    nextRevision = Math.max(nextRevision, revision);
    const { revision: _r, ...bare } = record;
    const key = dedupeKey(bare);
    const current = revisions.get(key);
    if (current !== undefined && current > revision) continue;
    const existingIndex = queue.findIndex((r) => dedupeKey(r) === key);
    if (existingIndex === -1) queue.push(bare);
    else queue[existingIndex] = bare;
    revisions.set(key, revision);
  }
  return performance.now() - t0;
}
for (const n of [1000, 5000, 10000, 20000, 40000]) {
  console.log(`N=${n}\thydrate loop ms=${bench(n).toFixed(0)}`);
}
