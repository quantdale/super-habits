import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { MODULE_TILES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { Card } from '@/core/ui/Card';
import { MetricTrio } from '@/core/ui/layout';
import { ProgressBar } from '@/core/ui/ProgressBar';
import { Text } from '@/core/ui/Text';
import type { TodoPriority } from './types';

export type PriorityBreakdownRow = {
  priority: TodoPriority;
  label: string;
  total: number;
  completed: number;
};

type TodoAsideRailProps = {
  totalCount: number;
  openCount: number;
  doneCount: number;
  overdueCount: number;
  dueTodayCount: number;
  breakdown: readonly PriorityBreakdownRow[];
  activePriority: TodoPriority | 'all';
  onSelectPriority: (priority: TodoPriority | 'all') => void;
};

const PRIORITY_TILE_STYLE: Record<
  TodoPriority,
  {
    tile: string;
    ink: string;
    icon: keyof typeof MaterialIcons.glyphMap;
  }
> = {
  urgent: {
    tile: MODULE_TILES.workout.tile,
    ink: MODULE_TILES.workout.ink,
    icon: 'priority-high',
  },
  normal: {
    tile: MODULE_TILES.todos.tile,
    ink: MODULE_TILES.todos.ink,
    icon: 'checklist',
  },
  low: {
    tile: MODULE_TILES.focus.tile,
    ink: MODULE_TILES.focus.ink,
    icon: 'low-priority',
  },
};

/**
 * Right-hand Momentum Mosaic aside column for the To Do workspace:
 * - `Daily overview` card with 3-column MetricTrio (Tasks / Open / Done) and sky progress bar
 * - `By priority` breakdown card with colored module-style icon tiles and real task counts
 */
export function TodoAsideRail({
  totalCount,
  openCount,
  doneCount,
  overdueCount,
  dueTodayCount,
  breakdown,
  activePriority,
  onSelectPriority,
}: TodoAsideRailProps) {
  const { tokens, resolvedTheme } = useAppTheme();
  const completionFraction = totalCount > 0 ? doneCount / totalCount : 0;
  const barAccent =
    resolvedTheme === 'dark' ? MODULE_TILES.todos.tile : MODULE_TILES.todos.onTileFill;

  return (
    <View className="gap-4">
      <Card variant="header" headerTitle="Daily overview" className="mb-0">
        <View className="gap-3">
          <MetricTrio
            items={[
              { id: 'tasks', value: totalCount, label: 'Tasks' },
              { id: 'open', value: openCount, label: 'Open' },
              { id: 'done', value: doneCount, label: 'Done' },
            ]}
          />
          <ProgressBar
            progress={completionFraction}
            accentColor={barAccent}
            trackColor={tokens.surfaceSunken}
            height={7}
            accessibilityLabel={`Task completion: ${doneCount} of ${totalCount} done`}
          />
          {dueTodayCount > 0 || overdueCount > 0 ? (
            <View className="flex-row flex-wrap items-center gap-1.5">
              {dueTodayCount > 0 ? (
                <Text variant="caption" tone="muted">
                  {`${dueTodayCount} due today`}
                </Text>
              ) : null}
              {dueTodayCount > 0 && overdueCount > 0 ? (
                <Text variant="caption" tone="muted">
                  ·
                </Text>
              ) : null}
              {overdueCount > 0 ? (
                <Text variant="caption" style={{ color: tokens.dangerText }}>
                  {`${overdueCount} overdue`}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </Card>

      <Card variant="header" headerTitle="By priority" className="mb-0">
        <View>
          {breakdown.map((row, index) => {
            const tileSpec = PRIORITY_TILE_STYLE[row.priority];
            const isSelected = activePriority === row.priority;
            const isLast = index === breakdown.length - 1;
            return (
              <Pressable
                key={row.priority}
                onPress={() => onSelectPriority(isSelected ? 'all' : row.priority)}
                accessibilityRole="button"
                accessibilityLabel={`${row.label} priority: ${row.total} tasks, ${row.completed} complete`}
                accessibilityState={{ selected: isSelected }}
                aria-pressed={isSelected}
                className={`flex-row items-center gap-3 py-[11px]${!isLast ? ' border-b' : ''}${isSelected ? ' -mx-1.5 rounded-xl px-1.5' : ''}`}
                style={({ pressed }) => [
                  !isLast && { borderBottomColor: tokens.border },
                  isSelected && { backgroundColor: tokens.surfaceElevated },
                  pressed && { opacity: 0.82 },
                ]}
              >
                <View
                  className="h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                  style={{ backgroundColor: tileSpec.tile }}
                >
                  <MaterialIcons name={tileSpec.icon} size={18} color={tileSpec.ink} />
                </View>
                <View className="min-w-0 flex-1 gap-[1px]">
                  <Text variant="bodyMd" className="font-bold" style={{ color: tokens.text }}>
                    {row.label}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {`${row.completed} complete`}
                  </Text>
                </View>
                <Text
                  variant="bodyMd"
                  className="shrink-0 font-bold tabular-nums"
                  style={{ color: tokens.text }}
                  numberOfLines={1}
                >
                  {row.total}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
    </View>
  );
}
