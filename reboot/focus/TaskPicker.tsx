import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Todo } from '@/core/db/types';
import type { FocusTarget } from '@/features/pomodoro/pomodoro.domain';
import { TactileButton } from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { STUDIO_TYPE, useWorldTheme, fieldStyle } from '@/reboot/theme';

const PAGE = 100;

/** Every open task, searchable once the list outgrows a glance. */
export function TaskPicker({
  todos,
  selectedId,
  live,
  onPick,
  onClose,
}: {
  /** Open tasks only. */
  todos: Todo[];
  selectedId: string | null;
  /** A session is running or paused, so the choice re-credits work in progress. */
  live: boolean;
  onPick: (target: FocusTarget) => void;
  onClose: () => void;
}) {
  const { palette } = useWorldTheme();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const needle = query.trim().toLocaleLowerCase();
  const matches = needle
    ? todos.filter((todo) => todo.title.toLocaleLowerCase().includes(needle))
    : todos;

  const option = (target: FocusTarget) => {
    const selected = (target?.id ?? null) === selectedId;
    return (
      <Pressable
        key={target?.id ?? 'none'}
        accessibilityRole="radio"
        accessibilityLabel={target?.title ?? 'No task'}
        aria-checked={selected}
        onPress={() => onPick(target)}
        cssInterop={false}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 52,
          paddingVertical: 10,
          paddingHorizontal: 12,
          borderRadius: 16,
          backgroundColor: selected || pressed ? palette.surfaceSubtle : 'transparent',
        })}
      >
        <Ionicons
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={22}
          color={selected ? palette.ink : palette.inkMuted}
        />
        <Text
          style={[
            STUDIO_TYPE.body,
            // Without minWidth an unbroken title sizes the row and is cut off.
            { flex: 1, minWidth: 0, color: palette.ink, fontWeight: selected ? '600' : '400' },
          ]}
        >
          {target?.title ?? 'No task'}
        </Text>
      </Pressable>
    );
  };

  return (
    <V2ModalDialog
      visible
      title="Choose a task"
      maxWidth={520}
      onClose={onClose}
      header={
        <View style={{ gap: 12 }}>
          <V2DialogHeader
            title="Choose a task"
            subtitle={
              live ? 'The timer keeps going. All of this session counts toward it.' : undefined
            }
            closeLabel="Close task list"
            onClose={onClose}
          />
          {todos.length > 6 ? (
            <TextInput
              accessibilityLabel="Search tasks"
              placeholder={`Search ${todos.length} tasks`}
              placeholderTextColor={palette.inkMuted}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              style={fieldStyle(palette)}
            />
          ) : null}
        </View>
      }
    >
      <View style={{ marginHorizontal: -8 }}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Task for this session">
          {needle ? null : option(null)}
          {matches.slice(0, limit).map((todo) => option({ id: todo.id, title: todo.title }))}
        </View>
        {matches.length > limit ? (
          <TactileButton
            label={`Show more (${matches.length - limit} left)`}
            tone="ghost"
            onPress={() => setLimit(limit + PAGE)}
          />
        ) : null}
        {matches.length === 0 ? (
          <Text style={[STUDIO_TYPE.body, { padding: 12, color: palette.inkSoft }]}>
            {needle ? 'No open task matches that.' : 'No open tasks. Focus works without one.'}
          </Text>
        ) : null}
      </View>
    </V2ModalDialog>
  );
}
