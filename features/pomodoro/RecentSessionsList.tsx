import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { MODULE_TILES } from '@/constants/sectionColors';
import { fonts, radius, spacing } from '@/core/theme/designTokens';
import type { PomodoroSession } from './types';
import { formatSessionDuration, formatSessionTime } from './pomodoro.domain';

type Props = {
  sessions: PomodoroSession[];
  /** When provided, rows become pressable for post-hoc note/link correction. */
  onEdit?: (session: PomodoroSession) => void;
  /** Maximum rows to display (defaults to 10). */
  maxRows?: number;
};

const DEFAULT_MAX_ROWS = 10;

/**
 * Recent completed-session history with Momentum Mosaic lavender icon tiles,
 * linked task/habit metadata, completion note preview, and tabular-nums duration.
 */
export function RecentSessionsList({ sessions, onEdit, maxRows = DEFAULT_MAX_ROWS }: Props) {
  const { tokens } = useAppTheme();
  const rows = sessions.filter((s) => s.session_type === 'focus').slice(0, maxRows);

  if (rows.length === 0) {
    return (
      <View
        style={[
          styles.emptyState,
          {
            backgroundColor: tokens.surfaceElevated,
            borderColor: tokens.border,
          },
        ]}
      >
        <View style={[styles.iconTile, { backgroundColor: MODULE_TILES.focus.tile }]}>
          <MaterialIcons name="timer" size={18} color={MODULE_TILES.focus.ink} />
        </View>
        <View style={styles.emptyTextCol}>
          <Text variant="label" style={{ color: tokens.text }}>
            No completed sessions yet
          </Text>
          <Text variant="caption" tone="muted" style={styles.emptySubtitle}>
            Finish a focus timer to build your session log.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {rows.map((session, index) => {
        const linkedTodoTitle = session.linked_todo_title ?? null;
        const linkedHabitName = session.linked_habit_name ?? null;
        const title = linkedTodoTitle ?? linkedHabitName ?? 'Focus session';
        const secondaryLink = linkedTodoTitle && linkedHabitName ? ` · ${linkedHabitName}` : '';
        const note = session.note ?? null;
        const isLast = index === rows.length - 1;

        const inner = (
          <View style={styles.rowInner}>
            <View style={[styles.iconTile, { backgroundColor: MODULE_TILES.focus.tile }]}>
              <MaterialIcons name="timer" size={18} color={MODULE_TILES.focus.ink} />
            </View>
            <View style={styles.textCol}>
              <Text
                variant="label"
                style={[styles.title, { color: tokens.text }]}
                numberOfLines={1}
              >
                {title}
              </Text>
              <Text variant="caption" tone="muted" style={styles.metaLine} numberOfLines={1}>
                {formatSessionTime(session.started_at)}
                {secondaryLink}
              </Text>
              {note ? (
                <Text variant="caption" tone="muted" style={styles.noteLine} numberOfLines={2}>
                  “{note}”
                </Text>
              ) : null}
            </View>
            <View style={styles.durationCol}>
              <Text
                variant="label"
                style={[styles.duration, { color: tokens.text }]}
                numberOfLines={1}
              >
                {formatSessionDuration(session.duration_seconds)}
              </Text>
            </View>
          </View>
        );

        const dividerStyle = !isLast
          ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tokens.border }
          : undefined;

        return onEdit ? (
          <Pressable
            key={session.id}
            accessibilityRole="button"
            accessibilityLabel={`Edit focus session from ${formatSessionTime(session.started_at)}`}
            onPress={() => onEdit(session)}
            style={({ pressed }) => [styles.row, dividerStyle, pressed ? { opacity: 0.72 } : null]}
          >
            {inner}
          </Pressable>
        ) : (
          <View key={session.id} style={[styles.row, dividerStyle]}>
            {inner}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    width: '100%',
  },
  row: {
    paddingVertical: 11,
    minHeight: 52,
    justifyContent: 'center',
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  title: {
    fontFamily: fonts.semibold,
  },
  metaLine: {
    marginTop: 1,
  },
  noteLine: {
    marginTop: 3,
    fontStyle: 'italic',
  },
  durationCol: {
    flexShrink: 0,
    alignItems: 'flex-end',
    paddingLeft: spacing.sm,
  },
  duration: {
    fontFamily: fonts.semibold,
    fontVariant: ['tabular-nums'],
  },
  emptyState: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 12,
  },
  emptyTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  emptySubtitle: {
    marginTop: 1,
  },
});
