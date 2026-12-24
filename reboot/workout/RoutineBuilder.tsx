import React, { useRef, useState } from 'react';
import { Pressable, Platform, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { TactileButton } from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { focusFieldAfterPress } from '@/reboot/components/rowFocus';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData } from '@/reboot/store/useRebootData';
import { STUDIO_TYPE, fieldStyle, useWorldTheme } from '@/reboot/theme';
import { MoveRow } from '@/reboot/workout/ExerciseStage';
import {
  EXERCISE_LIBRARY,
  filterExerciseLibrary,
  findExerciseDemoByName,
} from '@/reboot/workout/exerciseLibrary';
import { sameName, type RoutineDraft } from '@/reboot/workout/useRoutineDraft';
import { plural, sentenceCase } from '@/reboot/workout/workoutModel';

/** Names a routine and picks its exercises, from the library or typed by hand. */
export function RoutineBuilder({
  draft,
  onSaved,
}: {
  draft: RoutineDraft;
  onSaved: (name: string) => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound, triggerBurst, showError } = useRebootFX();
  const { createRoutineWithExercises } = useRebootData();
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const searchField = useRef<TextInput>(null);

  const typed = search.trim();
  const open = filterExerciseLibrary({ query: typed }).filter(
    (item) => !draft.exercises.some((name) => sameName(name, item.name)),
  );
  const suggestions = open.slice(0, typed ? 5 : 3);
  const known = EXERCISE_LIBRARY.some((item) => sameName(item.name, typed));
  const ready = draft.name.trim().length > 0 && draft.exercises.length > 0;

  const add = (names: readonly string[]) => {
    playSound('tick');
    draft.add(names);
    setSearch('');
    setError(null);
    focusFieldAfterPress(searchField.current);
  };
  const close = () => {
    if (!lock.current) draft.setOpen(false);
  };
  const save = async () => {
    if (!ready || lock.current) return;
    lock.current = true;
    setSaving(true);
    setError(null);
    const name = draft.name.trim();
    try {
      await createRoutineWithExercises({
        name,
        description: draft.description.trim() || 'Custom strength routine',
        goalTag: 'Strength',
        exercises: draft.exercises,
      });
      triggerBurst({ title: 'Routine saved', subtitle: name, color: palette.coral });
      draft.clear();
      setSearch('');
      draft.setOpen(false);
      onSaved(name);
    } catch (reason) {
      const message = getSaveFailureMessage(
        reason,
        'Could not save the routine. Check its name and exercises.',
      );
      setError(message);
      showError('Routine not saved', message);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  const label = (text: string) => (
    <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>{text}</Text>
  );
  const circle = (icon: 'add' | 'close', name: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={[
        { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
      ]}
    >
      <Ionicons name={icon} size={22} color={palette.inkSoft} />
    </Pressable>
  );

  return (
    <V2ModalDialog
      visible={draft.open}
      title="New routine"
      align="top"
      focusFirstInput
      onClose={close}
      header={
        <V2DialogHeader
          title="New routine"
          closeLabel="Close new routine"
          closeDisabled={saving}
          onClose={close}
        />
      }
      footer={
        <TactileButton
          label={saving ? 'Saving' : 'Save routine'}
          size="lg"
          fullWidth
          disabled={!ready || saving}
          onPress={() => void save()}
        />
      }
    >
      <View style={{ gap: 6 }}>
        {label('Name')}
        <TextInput
          value={draft.name}
          onChangeText={draft.setName}
          accessibilityLabel="Routine name"
          placeholder="Push day"
          placeholderTextColor={palette.inkMuted}
          style={fieldStyle(palette)}
        />
      </View>
      <View style={{ gap: 6 }}>
        {label('Description, if you want one')}
        <TextInput
          value={draft.description}
          onChangeText={draft.setDescription}
          accessibilityLabel="Routine description"
          placeholder="Chest, shoulders and triceps"
          placeholderTextColor={palette.inkMuted}
          style={fieldStyle(palette)}
        />
      </View>

      <View style={{ gap: 6 }}>
        {label(
          draft.exercises.length > 0 ? plural(draft.exercises.length, 'exercise') : 'Exercises',
        )}
        {draft.exercises.map((name) => {
          const demo = findExerciseDemoByName(name);
          return (
            <MoveRow
              key={name}
              exercise={demo}
              title={name}
              detail={demo ? sentenceCase(demo.equipment) : 'Your own exercise'}
              trailing={circle('close', `Remove ${name}`, () => {
                playSound('tap');
                draft.remove(name);
              })}
            />
          );
        })}
        <TextInput
          ref={searchField}
          value={search}
          onChangeText={setSearch}
          accessibilityLabel="Add an exercise"
          placeholder={`Search ${EXERCISE_LIBRARY.length} exercises or type your own`}
          placeholderTextColor={palette.inkMuted}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={() => {
            if (typed) add(typed.split(','));
          }}
          style={[fieldStyle(palette), { marginTop: 4 }]}
        />
        {typed && !known ? (
          <MoveRow
            icon="add"
            title={`Add “${typed}”`}
            detail="Your own exercise"
            last={suggestions.length === 0}
            onPress={() => add(typed.split(','))}
          />
        ) : null}
        {suggestions.map((item, index) => (
          <MoveRow
            key={item.id}
            exercise={item}
            title={item.name}
            detail={`${sentenceCase(item.equipment)}, ${item.difficulty.toLowerCase()}`}
            accessibilityLabel={`Add ${item.name}`}
            last={index === suggestions.length - 1}
            trailing={
              <View aria-hidden style={{ width: 44, alignItems: 'center' }}>
                <Ionicons name="add" size={22} color={palette.inkSoft} />
              </View>
            }
            onPress={() => add([item.name])}
          />
        ))}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={{ ...STUDIO_TYPE.label, color: palette.alert }}>
          {error}
        </Text>
      ) : null}
    </V2ModalDialog>
  );
}
