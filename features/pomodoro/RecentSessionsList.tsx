import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { MODULE_TILES } from '@/constants/sectionColors';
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
        className="flex-row items-center gap-3 rounded-2xl border p-3"
        style={{
          backgroundColor: tokens.surfaceElevated,
          borderColor: tokens.border,
        }}
      >
        <View
          className="h-9 w-9 shrink-0 items-center justify-center rounded-2xl"
          style={{ backgroundColor: MODULE_TILES.focus.tile }}
        >
          <MaterialIcons name="timer" size={18} color={MODULE_TILES.focus.ink} />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="label" style={{ color: tokens.text }}>
            No completed sessions yet
          </Text>
          <Text variant="caption" tone="muted" className="mt-px">
            Finish a focus timer to build your session log.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View className="w-full">
      {rows.map((session, index) => {
        const linkedTodoTitle = session.linked_todo_title ?? null;
        const linkedHabitName = session.linked_habit_name ?? null;
        const title = linkedTodoTitle ?? linkedHabitName ?? 'Focus session';
        const secondaryLink = linkedTodoTitle && linkedHabitName ? ` · ${linkedHabitName}` : '';
        const note = session.note ?? null;
        const isLast = index === rows.length - 1;

        const inner = (
          <View className="flex-row items-center gap-3">
            <View
              className="h-9 w-9 shrink-0 items-center justify-center rounded-2xl"
              style={{ backgroundColor: MODULE_TILES.focus.tile }}
            >
              <MaterialIcons name="timer" size={18} color={MODULE_TILES.focus.ink} />
            </View>
            <View className="min-w-0 flex-1 gap-px">
              <Text
                variant="label"
                className="font-semibold"
                style={{ color: tokens.text }}
                numberOfLines={1}
              >
                {title}
              </Text>
              <Text variant="caption" tone="muted" className="mt-px" numberOfLines={1}>
                {formatSessionTime(session.started_at)}
                {secondaryLink}
              </Text>
              {note ? (
                <Text variant="caption" tone="muted" className="mt-[3px] italic" numberOfLines={2}>
                  “{note}”
                </Text>
              ) : null}
            </View>
            <View className="shrink-0 items-end pl-2">
              <Text
                variant="label"
                className="font-semibold tabular-nums"
                style={{ color: tokens.text }}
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
            className="min-h-[52px] justify-center py-[11px] active:opacity-75"
            style={dividerStyle}
          >
            {inner}
          </Pressable>
        ) : (
          <View
            key={session.id}
            className="min-h-[52px] justify-center py-[11px]"
            style={dividerStyle}
          >
            {inner}
          </View>
        );
      })}
    </View>
  );
}
