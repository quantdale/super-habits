import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { MODULE_TILES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing } from '@/core/theme/designTokens';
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
    <View style={styles.rail}>
      <Card variant="header" headerTitle="Daily overview" className="mb-0">
        <View style={styles.overviewBody}>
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
            <View style={styles.statusRow}>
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
                style={({ pressed }) => [
                  styles.breakdownRow,
                  !isLast && {
                    borderBottomWidth: 1,
                    borderBottomColor: tokens.border,
                  },
                  isSelected && {
                    backgroundColor: tokens.surfaceElevated,
                    borderRadius: radius.sm,
                    marginHorizontal: -6,
                    paddingHorizontal: 6,
                  },
                  pressed && { opacity: 0.82 },
                ]}
              >
                <View style={[styles.iconTile, { backgroundColor: tileSpec.tile }]}>
                  <MaterialIcons name={tileSpec.icon} size={18} color={tileSpec.ink} />
                </View>
                <View style={styles.rowText}>
                  <Text variant="bodyMd" style={{ color: tokens.text, fontWeight: '700' }}>
                    {row.label}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {`${row.completed} complete`}
                  </Text>
                </View>
                <Text
                  variant="bodyMd"
                  style={[styles.rowCount, { color: tokens.text }]}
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

const styles = StyleSheet.create({
  rail: {
    gap: spacing.lg,
  },
  overviewBody: {
    gap: spacing.md,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 11,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  rowCount: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
});
