import { Text } from '@/core/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { Card } from '@/core/ui/Card';
import { Button } from '@/core/ui/Button';
import { PillChip } from '@/core/ui/PillChip';
import { useAppTheme } from '@/core/providers/themeContext';
import { SECTION_COLORS } from '@/constants/sectionColors';
import type { BodyWeightEntry, WorkoutModality, WorkoutWeightUnit } from '@/core/db/types';
import type { BodyWeightTrend, PersonalRecord, ExerciseHistoryEntry } from './workout.domain';
import {
  buildExerciseHistory,
  computeBodyWeightTrend,
  convertWeight,
  exerciseHistoryKey,
  formatWorkoutTime,
} from './workout.domain';
import type { WorkoutPerformanceRow } from './workout.data';

const COLOR = SECTION_COLORS.workout;

function formatRecord(record: PersonalRecord): string {
  const metrics: string[] = [];
  if (record.bestEstimated1RM > 0) {
    metrics.push(`est. 1RM ${Math.round(record.bestEstimated1RM)}`);
  }
  if (record.bestTopSetWeight > 0) metrics.push(`top ${record.bestTopSetWeight}`);
  if (record.bestRepSet) {
    metrics.push(`best reps ${record.bestRepSet.reps} @ ${record.bestRepSet.weight}`);
  }
  if (record.bestTimedDurationSeconds > 0) {
    metrics.push(`best ${formatWorkoutTime(record.bestTimedDurationSeconds)}`);
  }
  if (record.bestCardioDistance > 0) {
    metrics.push(`best distance ${record.bestCardioDistance}`);
  }
  return metrics.join(' · ') || 'No measurable performance yet';
}

function formatPerformanceLine(row: WorkoutPerformanceRow): string {
  const modality: WorkoutModality | null = row.modality;
  let result: string;
  if (modality === 'timed') {
    result = row.durationSeconds == null ? 'duration —' : `${row.durationSeconds}s`;
  } else if (modality === 'cardio') {
    result =
      [
        row.durationSeconds == null ? null : `${row.durationSeconds}s`,
        row.distance == null ? null : `${row.distance} distance`,
        row.pace == null ? null : `pace ${row.pace}`,
      ]
        .filter((value): value is string => value !== null)
        .join(' · ') || 'not recorded';
  } else if (modality === 'bodyweight') {
    result = `${row.reps ?? '—'} reps${row.weight == null ? '' : ` · +${row.weight} ${row.weightUnit ?? ''}`.trimEnd()}`;
  } else {
    result = `${row.weight ?? '—'} × ${row.reps ?? '—'}`;
  }
  return `${result}${row.effortValue != null ? ` · ${row.effortScale?.toUpperCase()} ${row.effortValue}` : ''}`;
}

export function WorkoutProgressCard({
  rows,
  records,
  bodyAreas,
  onSelectExercise,
  selectedExerciseKey,
  weightUnit = 'kg',
}: {
  rows: WorkoutPerformanceRow[];
  records: PersonalRecord[];
  bodyAreas: { area: string; sets: number }[];
  onSelectExercise: (key: string) => void;
  selectedExerciseKey: string | null;
  /** Display unit for exercise-history math (the user's weight unit). */
  weightUnit?: WorkoutWeightUnit;
}) {
  const { tokens } = useAppTheme();
  const rowsByExercise = new Map<string, WorkoutPerformanceRow[]>();
  for (const row of rows) {
    const key = exerciseHistoryKey(row);
    const history = rowsByExercise.get(key);
    if (history) history.push(row);
    else rowsByExercise.set(key, [row]);
  }
  const selectedExerciseRows = rowsByExercise.get(selectedExerciseKey ?? '') ?? [];
  const selectedExerciseName = selectedExerciseRows[0]?.exerciseName;
  const selectedRecord = records.find((record) => record.exerciseKey === selectedExerciseKey);
  const selectedHistory = selectedExerciseName
    ? buildExerciseHistory(
        selectedExerciseRows.map((row): ExerciseHistoryEntry => ({
          logId: row.logId,
          completedAt: row.completedAt,
          exerciseName: row.exerciseName,
          catalogExerciseId: row.catalogExerciseId,
          modality: row.modality ?? undefined,
          weight: row.weight,
          weightUnit: row.weightUnit,
          reps: row.reps,
          durationSeconds: row.durationSeconds,
          distance: row.distance,
          completed: row.completed === 1,
          setNumber: row.setNumber,
        })),
        weightUnit,
      )
    : null;
  return (
    <Card
      accentColor={COLOR}
      variant="header"
      headerTitle="Progress"
      headerSubtitle="PRs, exercise history, and explainable next steps."
      headerRight={<MaterialIcons name="trending-up" size={20} color={tokens.textOnAccent} />}
    >
      {records.length === 0 ? (
        <Text className="text-sm" style={{ color: tokens.textMuted }}>
          Complete recorded sets to see personal records and trends.
        </Text>
      ) : (
        <View className="gap-2">
          {records.slice(0, 5).map((record) => {
            const name =
              rowsByExercise.get(record.exerciseKey)?.[0]?.exerciseName ?? record.exerciseName;
            return (
              <Pressable
                key={record.exerciseKey}
                onPress={() => onSelectExercise(record.exerciseKey)}
                accessibilityRole="button"
                accessibilityLabel={`View progress for ${name}`}
                className="flex-row items-center justify-between rounded-xl border px-3 py-2"
                style={{ borderColor: tokens.border }}
              >
                <View className="min-w-0 flex-1">
                  <Text
                    className="text-sm font-semibold"
                    style={{ color: tokens.text }}
                    numberOfLines={1}
                  >
                    {name}
                  </Text>
                  <Text className="text-xs" style={{ color: tokens.textMuted }}>
                    {formatRecord(record)}
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color={tokens.iconMuted} />
              </Pressable>
            );
          })}
        </View>
      )}
      {rowsByExercise.size > 0 ? (
        <View className="mt-4">
          <Text
            className="mb-2 text-xs font-semibold uppercase"
            style={{ color: tokens.textMuted }}
          >
            Exercise history
          </Text>
          <View className="flex-row flex-wrap">
            {[...rowsByExercise].slice(0, 12).map(([key, [latest]]) => (
              <PillChip
                key={key}
                label={latest.exerciseName}
                active={selectedExerciseKey === key}
                color={COLOR}
                onPress={() => onSelectExercise(key)}
              />
            ))}
          </View>
          {selectedExerciseName ? (
            <View
              className="mt-2 rounded-xl border px-3 py-2"
              style={{ borderColor: tokens.border }}
            >
              <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
                {selectedExerciseName}
              </Text>
              {selectedRecord ? (
                <Text className="mt-1 text-xs" style={{ color: tokens.text }}>
                  {formatRecord(selectedRecord)}
                </Text>
              ) : null}
              {selectedHistory ? (
                <Text className="mt-2 text-xs" style={{ color: tokens.textMuted }}>
                  {selectedHistory.sessions} session
                  {selectedHistory.sessions === 1 ? '' : 's'} · {selectedHistory.performedSets}{' '}
                  performed sets
                  {selectedHistory.measurableVolume > 0
                    ? ` · volume ${Math.round(selectedHistory.measurableVolume)}`
                    : ''}
                  {selectedHistory.points.length > 1 &&
                  selectedHistory.bestEstimated1RM > 0 &&
                  selectedHistory.points[0]?.bestEstimated1RM !==
                    selectedHistory.points[selectedHistory.points.length - 1]?.bestEstimated1RM
                    ? ` · est. 1RM trend ${Math.round(selectedHistory.points[0]?.bestEstimated1RM ?? 0)} → ${Math.round(selectedHistory.points[selectedHistory.points.length - 1]?.bestEstimated1RM ?? 0)}`
                    : ''}
                  {selectedHistory.bestTimedDurationSeconds > 0
                    ? ` · best timed ${formatWorkoutTime(selectedHistory.bestTimedDurationSeconds)}`
                    : ''}
                  {selectedHistory.bestCardioDistance > 0
                    ? ` · best distance ${selectedHistory.bestCardioDistance}`
                    : ''}
                </Text>
              ) : null}
              {selectedHistory && selectedHistory.points.length > 1
                ? (() => {
                    const recentPoints = selectedHistory.points.slice(-8);
                    const pointValues = recentPoints.map((pt) =>
                      pt.bestEstimated1RM > 0
                        ? pt.bestEstimated1RM
                        : pt.measurableVolume > 0
                          ? pt.measurableVolume
                          : pt.bestTimedDurationSeconds > 0
                            ? pt.bestTimedDurationSeconds
                            : pt.bestCardioDistance > 0
                              ? pt.bestCardioDistance
                              : pt.performedSets,
                    );
                    const metricLabel = recentPoints.some((pt) => pt.bestEstimated1RM > 0)
                      ? 'Est. 1RM trend'
                      : recentPoints.some((pt) => pt.measurableVolume > 0)
                        ? 'Session volume trend'
                        : recentPoints.some((pt) => pt.bestTimedDurationSeconds > 0)
                          ? 'Timed hold trend'
                          : recentPoints.some((pt) => pt.bestCardioDistance > 0)
                            ? 'Distance trend'
                            : 'Performed sets trend';
                    const maxVal = Math.max(1, ...pointValues);
                    return (
                      <View
                        className="mt-3 rounded-xl border px-3 pt-2 pb-2"
                        style={{ borderColor: tokens.border }}
                      >
                        <Text
                          className="mb-2 text-[10px] font-semibold uppercase"
                          style={{ color: tokens.textMuted }}
                        >
                          {metricLabel}
                        </Text>
                        <View className="h-20 flex-row items-end gap-2">
                          {recentPoints.map((pt, idx) => {
                            const val = pointValues[idx] ?? 0;
                            const height = 14 + (val / maxVal) * 46;
                            return (
                              <View
                                key={`${pt.logId}-${idx}`}
                                className="min-w-0 flex-1 items-center justify-end"
                              >
                                <View
                                  className="w-full rounded-t-md"
                                  style={{ height, backgroundColor: `${COLOR}99` }}
                                />
                                <Text
                                  className="mt-1 text-[10px]"
                                  style={{ color: tokens.textMuted }}
                                >
                                  {new Date(pt.completedAt).toLocaleDateString('en', {
                                    month: 'numeric',
                                    day: 'numeric',
                                  })}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      </View>
                    );
                  })()
                : null}
              {selectedExerciseRows.slice(0, 8).map((row) => (
                <Text
                  key={`${row.logId}-${row.setNumber}`}
                  className="mt-1 text-xs"
                  style={{ color: tokens.textMuted }}
                >
                  {new Date(row.completedAt).toLocaleDateString('en', {
                    month: 'short',
                    day: 'numeric',
                  })}{' '}
                  · Set {row.setNumber} · {formatPerformanceLine(row)}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      {bodyAreas.length > 0 ? (
        <View className="mt-4">
          <Text
            className="mb-2 text-xs font-semibold uppercase"
            style={{ color: tokens.textMuted }}
          >
            Body-area distribution
          </Text>
          <View className="gap-2">
            {bodyAreas.slice(0, 8).map((entry) => {
              const maxSets = bodyAreas[0]?.sets ?? entry.sets;
              return (
                <View key={entry.area}>
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs capitalize" style={{ color: tokens.text }}>
                      {entry.area.replace('-', ' ')}
                    </Text>
                    <Text className="text-xs" style={{ color: tokens.textMuted }}>
                      {entry.sets} set{entry.sets === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <View
                    className="mt-1 h-2 overflow-hidden rounded-full"
                    style={{ backgroundColor: tokens.border }}
                  >
                    <View
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(8, Math.round((entry.sets / Math.max(1, maxSets)) * 100))}%`,
                        backgroundColor: `${COLOR}aa`,
                      }}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </Card>
  );
}

export function BodyWeightCard({
  entries,
  goalWeight,
  onAdd,
  onEdit,
  onDelete,
}: {
  entries: BodyWeightEntry[];
  goalWeight: { value: number; unit: 'kg' | 'lb' } | null;
  onAdd: () => void;
  onEdit: (entry: BodyWeightEntry) => void;
  onDelete: (entry: BodyWeightEntry) => void;
}) {
  const { tokens } = useAppTheme();
  const trend: BodyWeightTrend = computeBodyWeightTrend(entries);
  const chartUnit = trend.latest?.unit ?? 'kg';
  const chartEntries = entries.slice(0, 7).reverse();
  const chartValues = chartEntries.map((entry) =>
    convertWeight(entry.weight, entry.unit, chartUnit),
  );
  const chartMin = chartValues.length > 0 ? Math.min(...chartValues) : 0;
  const chartMax = chartValues.length > 0 ? Math.max(...chartValues) : 1;
  const chartRange = Math.max(0.1, chartMax - chartMin);
  return (
    <Card
      accentColor={COLOR}
      variant="header"
      headerTitle="Body weight"
      headerSubtitle="Measured history stays in the unit you entered."
      headerRight={<MaterialIcons name="monitor-weight" size={20} color={tokens.textOnAccent} />}
    >
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="text-2xl font-semibold" style={{ color: tokens.text }}>
            {trend.latest ? `${trend.latest.weight} ${trend.latest.unit}` : '—'}
          </Text>
          <Text className="mt-1 text-xs" style={{ color: tokens.textMuted }}>
            {trend.change == null
              ? 'Add two entries for a trend'
              : `${trend.change > 0 ? '+' : ''}${trend.change.toFixed(1)} ${trend.first?.unit ?? ''} since first entry`}
          </Text>
          {goalWeight ? (
            <Text className="mt-1 text-xs font-semibold" style={{ color: tokens.text }}>
              Goal · {goalWeight.value} {goalWeight.unit}
            </Text>
          ) : null}
        </View>
        <Button label="Log weight" onPress={onAdd} color={COLOR} />
      </View>
      {chartEntries.length > 0 ? (
        <View className="mt-4 rounded-xl border px-3 pt-3" style={{ borderColor: tokens.border }}>
          <Text
            className="mb-2 text-xs font-semibold uppercase"
            style={{ color: tokens.textMuted }}
          >
            Recent trend · {chartUnit}
          </Text>
          <View className="h-24 flex-row items-end gap-2">
            {chartEntries.map((entry, index) => {
              const value = chartValues[index] ?? chartMin;
              const height = 18 + ((value - chartMin) / chartRange) * 54;
              return (
                <View key={entry.id} className="min-w-0 flex-1 items-center justify-end">
                  <View
                    className="w-full rounded-t-lg"
                    style={{ height, backgroundColor: `${COLOR}88` }}
                  />
                  <Text className="mt-1 text-[10px]" style={{ color: tokens.textMuted }}>
                    {new Date(entry.measured_at).toLocaleDateString('en', {
                      month: 'numeric',
                      day: 'numeric',
                    })}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
      {entries.slice(0, 5).map((entry) => (
        <View key={entry.id} className="mt-2 flex-row items-center gap-2">
          <Text className="min-w-0 flex-1 text-xs" style={{ color: tokens.textMuted }}>
            {new Date(entry.measured_at).toLocaleDateString('en', {
              month: 'short',
              day: 'numeric',
            })}{' '}
            · {entry.weight} {entry.unit}
            {entry.note ? ` · ${entry.note}` : ''}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit body weight ${entry.measured_at}`}
            onPress={() => onEdit(entry)}
            className="rounded-lg px-2 py-1"
            style={{ backgroundColor: tokens.surfaceElevated }}
          >
            <Text className="text-[11px] font-semibold" style={{ color: tokens.text }}>
              Edit
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete body weight ${entry.measured_at}`}
            onPress={() => onDelete(entry)}
            className="rounded-lg px-2 py-1"
            style={{ backgroundColor: tokens.surfaceElevated }}
          >
            <Text className="text-[11px] font-semibold" style={{ color: tokens.dangerText }}>
              Delete
            </Text>
          </Pressable>
        </View>
      ))}
    </Card>
  );
}

export function WorkoutTotalsCard({
  sessions,
  sets,
  durationSeconds,
  volume,
  trainingDays,
}: {
  sessions: number;
  sets: number;
  durationSeconds: number;
  volume: number;
  trainingDays: number;
}) {
  const { tokens } = useAppTheme();
  return (
    <Card accentColor={COLOR}>
      <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
        Training totals
      </Text>
      <View className="mt-3 flex-row flex-wrap gap-3">
        {[
          ['Sessions', sessions],
          ['Completed sets', sets],
          ['Training days', trainingDays],
          ['Training time', formatWorkoutTime(durationSeconds)],
          ['Measurable volume', Math.round(volume)],
        ].map(([label, value]) => (
          <View
            key={String(label)}
            className="min-w-[105px] flex-1 rounded-xl border px-3 py-2"
            style={{ borderColor: tokens.border }}
          >
            <Text className="text-lg font-semibold" style={{ color: tokens.text }}>
              {String(value)}
            </Text>
            <Text className="text-[11px]" style={{ color: tokens.textMuted }}>
              {label}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
