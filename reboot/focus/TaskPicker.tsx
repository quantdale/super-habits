import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Todo } from '@/core/db/types';
import type { FocusTarget } from '@/features/pomodoro/pomodoro.domain';
import { TactileButton, TactileCard } from '@/reboot/components/TactileKit';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { SANS_FONT, STUDIO_LAYOUT, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';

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
          minHeight: 48,
          paddingVertical: 10,
          paddingHorizontal: 12,
          borderRadius: 14,
          backgroundColor: selected
            ? palette.violetSoft
            : pressed
              ? palette.surfaceSubtle
              : 'transparent',
        })}
      >
        <Ionicons
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={20}
          color={selected ? palette.violet : palette.inkMuted}
        />
        <Text
          style={[
            STUDIO_TYPE.body,
            // Without minWidth an unbroken title sizes the row and is cut off.
            { flex: 1, minWidth: 0, color: palette.ink, fontWeight: selected ? '700' : '500' },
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
      onClose={onClose}
      backdropStyle={{ backgroundColor: 'rgba(14, 13, 21, 0.68)', padding: 12 }}
    >
      <TactileCard
        variant="hero"
        style={{ width: '100%', maxWidth: 520, maxHeight: '100%', flexShrink: 1, padding: 16 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text
            accessibilityRole="header"
            style={[STUDIO_TYPE.section, { flex: 1, color: palette.ink }]}
          >
            Choose a task
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close task list"
            onPress={onClose}
            style={{
              width: STUDIO_LAYOUT.target,
              height: STUDIO_LAYOUT.target,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="close" size={24} color={palette.inkSoft} />
          </Pressable>
        </View>
        {live ? (
          <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft, marginBottom: 8 }]}>
            The timer keeps going. All of this session counts toward your choice.
          </Text>
        ) : null}
        {todos.length > 6 ? (
          <TextInput
            accessibilityLabel="Search tasks"
            placeholder={`Search ${todos.length} tasks`}
            placeholderTextColor={palette.inkMuted}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            style={{
              minHeight: 46,
              marginBottom: 8,
              paddingHorizontal: 14,
              borderRadius: 14,
              borderWidth: 1.5,
              borderColor: palette.borderStrong,
              backgroundColor: palette.surfaceSubtle,
              color: palette.ink,
              fontFamily: SANS_FONT,
              fontSize: 16,
            }}
          />
        ) : null}
        <ScrollView
          style={{ flexShrink: 1 }}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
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
        </ScrollView>
      </TactileCard>
    </V2ModalDialog>
  );
}
