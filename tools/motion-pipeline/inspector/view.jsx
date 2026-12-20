import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Exercise3DCanvas } from '@/reboot/workout/studio3d/Exercise3DCanvas';
import { getExerciseDemoById } from '@/reboot/workout/exerciseLibrary';
import { loadShanimClip } from '@/reboot/workout/studio3d/clipLoader';
import {
  evaluateSkinnedClipFK,
  jointInteriorAngleDeg,
} from '@/reboot/workout/studio3d/skinnedClips/fkEvaluator';

const flags = [
  'Visually reviewed',
  'Reference compared',
  'Investigate',
  'Needs correction',
  'Corrected and reverified',
  'Independently reviewed',
  'Owner accepted',
];
const key = (r) => `quality:1:${r.animId}:${r.revision}`;
function stored(row) {
  return JSON.parse(localStorage.getItem(key(row)) || '{}');
}
function exportRows(rows, notes) {
  const a = document.createElement('a');
  a.download = 'exercise-review.json';
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          rows.map((r) => ({ ...r, review: notes[r.animId] })),
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function App({ rows }) {
  const [row, select] = useState(
    () => rows.find((r) => r.animId === location.hash.slice(1)) ?? rows[0],
  );
  React.useEffect(() => {
    const follow = () => select(rows.find((r) => r.animId === location.hash.slice(1)) ?? rows[0]);
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [rows]);
  const [notes, setNotes] = useState(() =>
    Object.fromEntries(rows.map((r) => [r.animId, stored(r)])),
  );
  const [search, query] = useState(''),
    [group, filter] = useState(''),
    [status, show] = useState('');
  function save(change) {
    const edit = { ...notes[row.animId], ...change, updated: new Date().toISOString() };
    localStorage.setItem(key(row), JSON.stringify(edit));
    setNotes({ ...notes, [row.animId]: edit });
  }
  const visible = rows.filter((r) => {
    const n = notes[r.animId];
    const filters = {
      'Not reviewed': !n[flags[0]],
      'Historical warning': r.legacy.includes('WARN'),
      'Correlation warning': r.finding.includes('reference_correlation'),
      'Retained V1': !r.audit,
      'Proxy failure': r.audit && !r.audit.passed,
    };
    return (
      (!group || r.bodyPart === group) &&
      (!status || (filters[status] ?? n[status])) &&
      [r.animId, r.name, r.equipment, r.sourceLane, r.status, r.movementFamily]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  });
  return (
    <>
      <header>
        <strong>Super Habits · Exercise Quality Inspector</strong>
        <span>
          {rows.filter((r) => notes[r.animId][flags[0]]).length} / {rows.length} visually reviewed
        </span>
        <button onClick={() => exportRows(rows, notes)}>Export JSON</button>
      </header>
      <main>
        <aside>
          <input
            type="search"
            placeholder="Exercise, equipment or source"
            value={search}
            onChange={(e) => query(e.target.value)}
          />
          <div className="bar">
            <select aria-label="Category" onChange={(e) => filter(e.target.value)}>
              <option value="">All groups</option>
              {[...new Set(rows.map((r) => r.bodyPart))].sort().map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <select aria-label="Findings" onChange={(e) => show(e.target.value)}>
              <option value="">All findings</option>
              {[
                'Not reviewed',
                'Historical warning',
                'Correlation warning',
                'Retained V1',
                'Proxy failure',
                ...flags,
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </div>
          <p>{visible.length} exercises</p>
          <nav>
            {visible.map((r) => (
              <button
                key={r.animId}
                aria-current={row === r}
                onClick={() => {
                  location.hash = r.animId;
                  select(r);
                }}
              >
                {r.name}
                <small>
                  {r.bodyPart} · {r.equipment} · {r.audit ? r.legacy : 'V1 only'}
                </small>
              </button>
            ))}
          </nav>
        </aside>
        <section>
          <Player key={row.animId} row={row} note={notes[row.animId]} save={save} />
        </section>
      </main>
    </>
  );
}
function Pane({ mode, props }) {
  const [active, set] = useState('loading');
  return (
    <div className="pane">
      <Exercise3DCanvas {...props} rigMode={mode} onActiveRigChange={set} />
      <b>
        {active === 'skinned'
          ? 'V2'
          : active === 'baseline'
            ? mode === 'baseline'
              ? 'V1'
              : 'V1 fallback'
            : 'Loading…'}
      </b>
    </div>
  );
}
function Joints({ clip, t }) {
  const { positions: p } = evaluateSkinnedClipFK(clip, t);
  const pair = (a, b, c) =>
    ['l', 'r']
      .map(
        (side) =>
          jointInteriorAngleDeg(...[a, b, c].map((j) => p[j + '_' + side])).toFixed(1) + '°',
      )
      .join(' / ');
  return (
    <p>
      Interior angles L / R · Knees {pair('thigh', 'calf', 'foot')} · Elbows{' '}
      {pair('upperarm', 'lowerarm', 'hand')}
    </p>
  );
}
function Player({ row: r, note, save }) {
  const [t, seek] = useState(0),
    [playing, play] = useState(false),
    [rate, speed] = useState(1),
    [mode, view] = useState(r.audit ? 'skinned' : 'baseline'),
    [angle, turn] = useState('three_quarter'),
    [zoom, scale] = useState(1),
    [clip, setClip] = useState(null),
    [phase, setPhase] = useState(0);
  const [src, source] = useState(''),
    [start, offset] = useState(r.window?.start ?? 0),
    [length, span] = useState(r.window?.length ?? r.durationSec),
    [sync, link] = useState(false);
  const video = useRef(null),
    exercise = getExerciseDemoById(r.id),
    a = r.audit,
    frames = r.frames ?? Math.round(r.durationSec * 60);
  useEffect(() => {
    if (a) void loadShanimClip(r.animId).then(setClip);
  }, [r]);
  useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src);
    },
    [src],
  );
  useEffect(() => {
    if (!playing) return;
    let last = performance.now(),
      id;
    function tick(now) {
      const delta = ((now - last) * rate) / (1000 * r.durationSec);
      last = now;
      seek((v) => (v + delta) % 1);
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, rate, r]);
  useEffect(() => {
    const v = video.current;
    if (!v || !sync || !v.duration) return;
    const goal = start + t * length;
    if (!v.seeking && Math.abs(goal - v.currentTime) > (playing ? 0.06 : 0.001))
      v.currentTime = goal;
  }, [t, start, length, sync, playing]);
  const frame = Math.floor(t * frames + 1e-8) % frames;
  function jump(v) {
    play(false);
    seek((v + 1) % 1);
  }
  const props = {
    exercise,
    angleId: angle,
    angleTrigger: 0,
    playing: false,
    speed: 1,
    showMuscles: false,
    scrubCycle01: t,
    zoomMultiplier: zoom,
    isDarkTheme: true,
    height: mode === 'compare' ? 330 : 420,
  };
  return (
    <>
      <small>
        {r.status} · {r.sourceLane} · {r.movementFamily} · {r.equipment}
      </small>
      <h1>{r.name}</h1>
      <div className="bar">
        <select aria-label="Version" value={mode} onChange={(e) => view(e.target.value)}>
          <option value="baseline">V1</option>
          {a && (
            <>
              <option value="skinned">V2</option>
              <option value="compare">Compare V1 + V2</option>
            </>
          )}
        </select>
        {['three_quarter', 'front', 'side', 'rear'].map((v) => (
          <button key={v} aria-pressed={angle === v} onClick={() => turn(v)}>
            {v.replace('_', ' ')}
          </button>
        ))}
        <label>
          Zoom{' '}
          <input
            type="range"
            min="0.55"
            max="1.6"
            step="0.05"
            value={2 - zoom}
            onChange={(e) => scale(2 - Number(e.target.value))}
          />
        </label>
      </div>
      <div className="stage">
        {mode !== 'skinned' && (
          <Pane
            mode="baseline"
            props={{ ...props, onPhaseChange: mode === 'baseline' ? setPhase : undefined }}
          />
        )}
        {mode !== 'baseline' && (
          <Pane mode="skinned" props={{ ...props, onPhaseChange: setPhase }} />
        )}
        {src && (
          <video
            ref={video}
            muted
            controls={!sync}
            playsInline
            src={src}
            onLoadedMetadata={(e) => {
              if (sync) e.target.currentTime = start;
            }}
          />
        )}
      </div>
      <input
        aria-label="Cycle"
        type="range"
        min="0"
        max={frames - 1}
        value={frame}
        onChange={(e) => jump(Number(e.target.value) / frames)}
      />
      <div className="bar">
        <button onClick={() => jump((frame - 1) / frames)}>−1</button>
        <button className="primary" onClick={() => play(!playing)}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button onClick={() => jump((frame + 1) / frames)}>+1</button>
        <select aria-label="Speed" value={rate} onChange={(e) => speed(Number(e.target.value))}>
          {[0.1, 0.25, 0.5, 1, 1.5, 2].map((v) => (
            <option value={v} key={v}>
              {v}×
            </option>
          ))}
        </select>
        <span>
          {frame + 1}/{frames} · {(t * r.durationSec).toFixed(3)} / {r.durationSec}s ·{' '}
          {exercise.phaseLabels[phase]}
        </span>
      </div>
      <div className="bar">
        {r.phases?.map((v, i) => (
          <button key={i} onClick={() => jump(v)}>
            {exercise.phaseLabels[i]}
          </button>
        ))}
      </div>
      <article>
        <strong>M6 · {r.legacy}</strong> {r.finding}
        {a && (
          <>
            <p>
              Shipped V2 · 192 samples · {a.passed ? 'Kinematics pass' : a.issues.join('; ')} ·
              floor {a.floor} cm · loop gap {a.loop} cm · min angle {a.angle}°
            </p>
            <p>
              Proxy penetration {a.forbidden} cm · contact compression {a.compression} cm{' '}
              {a.pair && <button onClick={() => jump(a.cycle)}>Go to {a.pair}</button>}
            </p>
            {clip && <Joints clip={clip} t={t} />}
          </>
        )}
      </article>
      {r.skin.length > 0 && (
        <details>
          <summary>V2 mesh · lowest point and peak triangle crossings</summary>
          <p>Adjacent skin, shoe seams and normal contact can also cross. Counts are not depth.</p>
          <div className="bar">
            {r.skin.map(({ label, cycle }) => (
              <button
                key={label}
                onClick={() => {
                  view('skinned');
                  jump(cycle);
                }}
              >
                {label} · {(cycle * r.durationSec).toFixed(3)}s
              </button>
            ))}
          </div>
        </details>
      )}
      <details>
        <summary>Local reference · {r.video}</summary>
        <input
          type="file"
          accept="video/*"
          onChange={(e) => {
            const f = e.target.files[0];
            if (!f) return;
            source(URL.createObjectURL(f));
            link(Boolean(r.window) && f.name === r.video);
            save({ reference: f.name });
          }}
        />
        <p>
          {r.window ? 'Cached cycle estimate, verify alignment' : 'Set cycle manually'} · video
          stays on this device
        </p>
        <div className="bar">
          <label>
            Start (s){' '}
            <input
              type="number"
              min="0"
              step="0.01"
              value={start}
              onChange={(e) => offset(Number(e.target.value))}
            />
          </label>
          <label>
            Length (s){' '}
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={length}
              onChange={(e) => span(Number(e.target.value))}
            />
          </label>
          <label>
            <input type="checkbox" checked={sync} onChange={(e) => link(e.target.checked)} /> Sync
            cycle
          </label>
        </div>
      </details>
      <details open>
        <summary>Review · saved in this browser</summary>
        <div className="bar">
          {flags.map((v) => (
            <label key={v}>
              <input
                type="checkbox"
                checked={!!note[v]}
                onChange={(e) => save({ [v]: e.target.checked })}
              />
              {v}
            </label>
          ))}
        </div>
        <textarea
          placeholder="Reviewer, angles, observations, correction and retest evidence"
          value={note.text ?? ''}
          onChange={(e) => save({ text: e.target.value })}
        />
        <button
          onClick={() =>
            save({
              text:
                (note.text ?? '') +
                `\n${mode} · ${angle} · ${(t * r.durationSec).toFixed(3)}s · ${src ? `reference ${start}s + ${length}s` : ''}: `,
            })
          }
        >
          Mark this frame
        </button>
      </details>
    </>
  );
}
fetch('/catalog.json')
  .then((r) => r.json())
  .then((rows) => createRoot(document.getElementById('root')).render(<App rows={rows} />));
