import React, { useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { HabitProgressMedallion } from '@/reboot/components/habits/HabitProgressMedallion';
import {
  ALL_HABIT_WEEKDAYS,
  WEEKDAY_HABIT_WEEKDAYS,
  WEEKEND_HABIT_WEEKDAYS,
  formatHabitSchedule,
  getHabitSchedulePreset,
  normalizeHabitWeekdays,
  type HabitSchedulePreset,
  type HabitWeekday,
} from '@/features/habits/habits.domain';
import { useRebootFX } from '@/reboot/rebootFxContext';
import {
  DISPLAY_FONT,
  MONO_FONT,
  SANS_FONT,
  STUDIO_TYPE,
  pickOnFillInk,
  useWorldTheme,
} from '@/reboot/theme';
import { FilterChip, TactileButton, TactileCard } from '@/reboot/components/TactileKit';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import {
  CATEGORIES,
  ICON_OPTIONS,
  STARTER_HABITS,
  SWATCHES,
  resolveHabitIconGlyph,
} from '@/reboot/components/habits/habitVisuals';
import {
  habitDraftError,
  sanitizeTargetText,
  stepTargetText,
  type HabitDraft,
} from '@/reboot/habits/habitGarden';

const webPointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;

const SCHEDULES: readonly {
  id: HabitSchedulePreset;
  label: string;
  days: readonly HabitWeekday[];
}[] = [
  { id: 'every_day', label: 'Every day', days: ALL_HABIT_WEEKDAYS },
  { id: 'weekdays', label: 'Weekdays', days: WEEKDAY_HABIT_WEEKDAYS },
  { id: 'weekends', label: 'Weekends', days: WEEKEND_HABIT_WEEKDAYS },
];
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function selectedProps(selected: boolean) {
  return {
    accessibilityState: { selected },
    'aria-selected': selected,
    ...(Platform.OS === 'web' ? ({ 'aria-pressed': selected } as object) : {}),
  };
}

function StepButton({
  icon,
  label,
  onPress,
}: {
  icon: 'add' | 'remove';
  label: string;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        playSound('tick');
        onPress();
      }}
      style={[
        {
          width: 44,
          height: 48,
          borderRadius: 14,
          borderWidth: 1.5,
          borderColor: palette.borderStrong,
          backgroundColor: palette.surface,
          alignItems: 'center',
          justifyContent: 'center',
        },
        webPointer,
      ]}
    >
      <Ionicons name={icon} size={18} color={palette.ink} />
    </Pressable>
  );
}

/** Create and edit share one form: name and amount first, everything else one tap away. */
export function HabitEditorDialog({
  visible,
  title,
  initialDraft,
  mode,
  onSave,
  onClose,
}: {
  visible: boolean;
  title: string;
  initialDraft: HabitDraft;
  mode: 'create' | 'edit';
  /** Rejects on failure so the form can keep the input and explain. */
  onSave: (draft: HabitDraft) => Promise<void>;
  onClose: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound, showError, reduceMotion } = useRebootFX();
  const { width } = useWindowDimensions();
  const compact = width < 480;

  const [draft, setDraft] = useState(initialDraft);
  const [moreOpen, setMoreOpen] = useState(false);
  const [customDays, setCustomDays] = useState(
    () => getHabitSchedulePreset(initialDraft.weekdays) === 'custom',
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const patch = (next: Partial<HabitDraft>) => {
    setDraft((prev) => ({ ...prev, ...next }));
    setError(null);
  };

  const save = async () => {
    if (!draft.name.trim() || savingRef.current) return;
    const invalid = habitDraftError(draft);
    if (invalid) {
      setError(invalid);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSave(draft);
      if (mode === 'create') {
        setDraft(initialDraft);
        setMoreOpen(false);
        setCustomDays(false);
      }
      onClose();
    } catch (err) {
      const message = getSaveFailureMessage(err, 'Could not save habit.');
      setError(message);
      showError('Habit not saved', message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const preset = getHabitSchedulePreset(draft.weekdays);
  const categoryLabel = CATEGORIES.find((c) => c.id === draft.category)?.label ?? 'Anytime';
  const label = [STUDIO_TYPE.label, { color: palette.inkSoft }];
  const field = {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: palette.borderStrong,
    backgroundColor: palette.surfaceSubtle,
    color: palette.ink,
    fontFamily: SANS_FONT,
    fontWeight: '700',
    fontSize: 16,
    paddingHorizontal: 14,
  } as const;

  return (
    <V2ModalDialog
      visible={visible}
      animationType={reduceMotion ? 'none' : 'fade'}
      title={title}
      focusFirstInput={mode === 'create'}
      scroll
      backdropStyle={{ padding: compact ? 6 : 20 }}
      onClose={onClose}
    >
      <TactileCard
        variant="hero"
        style={{ width: '100%', maxWidth: 500, padding: compact ? 16 : 24, gap: 16 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <HabitProgressMedallion
            icon={draft.icon}
            color={draft.color}
            ratio={1}
            done={false}
            size={46}
          />
          <Text
            accessibilityRole="header"
            style={[STUDIO_TYPE.section, { flex: 1, fontSize: 22, color: palette.ink }]}
          >
            {title}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Close ${title.toLowerCase()} modal`}
            onPress={onClose}
            style={[
              { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
              webPointer,
            ]}
          >
            <Ionicons name="close" size={24} color={palette.inkSoft} />
          </Pressable>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={label}>Name</Text>
          <TextInput
            accessibilityLabel="Habit name"
            value={draft.name}
            onChangeText={(name) => patch({ name })}
            placeholder="e.g. Drink water"
            placeholderTextColor={palette.inkMuted}
            style={field}
          />
        </View>

        {mode === 'create' && !draft.name ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={{ marginHorizontal: compact ? -16 : -24, flexGrow: 0 }}
            contentContainerStyle={{ gap: 8, paddingHorizontal: compact ? 16 : 24 }}
          >
            {STARTER_HABITS.map((starter) => (
              <Pressable
                key={starter.name}
                accessibilityRole="button"
                accessibilityLabel={`Use template ${starter.name}`}
                onPress={() => {
                  playSound('tap');
                  patch({
                    name: starter.name,
                    targetText: String(starter.target),
                    unit: starter.unit,
                    color: starter.color,
                    icon: starter.icon,
                    category: starter.category,
                  });
                }}
                style={[
                  {
                    minHeight: 44,
                    paddingHorizontal: 12,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: palette.border,
                    backgroundColor: palette.surfaceSubtle,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                  },
                  webPointer,
                ]}
              >
                <Ionicons
                  name={resolveHabitIconGlyph(starter.icon)}
                  size={14}
                  color={palette.inkSoft}
                />
                <Text style={label}>{starter.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ gap: 6 }}>
            <Text style={label}>Times a day</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <StepButton
                icon="remove"
                label="Decrease daily target"
                onPress={() => patch({ targetText: stepTargetText(draft.targetText, -1) })}
              />
              <TextInput
                accessibilityLabel="Daily target value"
                value={draft.targetText}
                onChangeText={(text) => patch({ targetText: sanitizeTargetText(text) })}
                keyboardType="numeric"
                style={[
                  field,
                  {
                    width: 52,
                    paddingHorizontal: 4,
                    textAlign: 'center',
                    fontFamily: MONO_FONT,
                    fontSize: 18,
                  },
                ]}
              />
              <StepButton
                icon="add"
                label="Increase daily target"
                onPress={() => patch({ targetText: stepTargetText(draft.targetText, 1) })}
              />
            </View>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text style={label}>Unit (optional)</Text>
            <TextInput
              accessibilityLabel="Unit label"
              value={draft.unit}
              onChangeText={(unit) => patch({ unit })}
              placeholder="e.g. glasses"
              placeholderTextColor={palette.inkMuted}
              maxLength={24}
              style={[field, { width: '100%' }]}
            />
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={moreOpen ? 'Hide more options' : 'Show more options'}
          aria-expanded={moreOpen}
          onPress={() => {
            playSound('tick');
            setMoreOpen((open) => !open);
          }}
          style={[
            {
              minHeight: 48,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              borderTopWidth: 1,
              borderTopColor: palette.border,
              paddingTop: 10,
            },
            webPointer,
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: 15,
                color: palette.ink,
              }}
            >
              More options
            </Text>
            <Text style={[label, { fontWeight: '500' }]}>
              {draft.weekdays.length > 0 ? formatHabitSchedule(draft.weekdays) : 'No days chosen'} ·{' '}
              {categoryLabel} · color and icon
            </Text>
          </View>
          <Ionicons
            name={moreOpen ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={palette.inkSoft}
          />
        </Pressable>

        {moreOpen ? (
          <>
            <View style={{ gap: 8 }}>
              <Text style={label}>Days</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {SCHEDULES.map((schedule) => (
                  <FilterChip
                    key={schedule.id}
                    label={schedule.label}
                    active={!customDays && preset === schedule.id}
                    accent={draft.color}
                    onPress={() => {
                      setCustomDays(false);
                      patch({ weekdays: schedule.days });
                    }}
                  />
                ))}
                <FilterChip
                  label="Custom"
                  active={customDays}
                  accent={draft.color}
                  onPress={() => setCustomDays(true)}
                />
              </View>
              {customDays ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {ALL_HABIT_WEEKDAYS.map((day) => (
                    <FilterChip
                      key={day}
                      label={DAY_NAMES[day - 1]}
                      active={draft.weekdays.includes(day)}
                      accent={draft.color}
                      onPress={() =>
                        patch({
                          weekdays: normalizeHabitWeekdays(
                            draft.weekdays.includes(day)
                              ? draft.weekdays.filter((d) => d !== day)
                              : [...draft.weekdays, day],
                          ),
                        })
                      }
                    />
                  ))}
                </View>
              ) : null}
            </View>

            <View style={{ gap: 8 }}>
              <Text style={label}>Time of day</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {CATEGORIES.map((category) => (
                  <FilterChip
                    key={category.id}
                    label={category.label}
                    active={draft.category === category.id}
                    accent={draft.color}
                    onPress={() => patch({ category: category.id })}
                  />
                ))}
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={label}>Color</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {SWATCHES.map((swatch) => {
                  const selected = draft.color === swatch.hex;
                  return (
                    <Pressable
                      key={swatch.hex}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${swatch.name} color`}
                      {...selectedProps(selected)}
                      onPress={() => {
                        playSound('tap');
                        patch({ color: swatch.hex });
                      }}
                      style={[
                        {
                          width: 44,
                          height: 44,
                          borderRadius: 99,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderWidth: 2.5,
                          borderColor: selected ? palette.ink : 'transparent',
                        },
                        webPointer,
                      ]}
                    >
                      <View
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 99,
                          backgroundColor: swatch.hex,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {selected ? (
                          <Ionicons name="checkmark" size={17} color={pickOnFillInk(swatch.hex)} />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={label}>Icon</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {ICON_OPTIONS.map((option) => {
                  const selected = draft.icon === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${option.label} icon`}
                      {...selectedProps(selected)}
                      onPress={() => {
                        playSound('tap');
                        patch({ icon: option.id });
                      }}
                      style={[
                        {
                          width: 46,
                          height: 46,
                          borderRadius: 14,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: selected ? draft.color : palette.surfaceSubtle,
                          borderWidth: 1.5,
                          borderColor: selected ? palette.ink : palette.border,
                        },
                        webPointer,
                      ]}
                    >
                      <Ionicons
                        name={resolveHabitIconGlyph(option.id)}
                        size={20}
                        color={selected ? pickOnFillInk(draft.color) : palette.inkSoft}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </>
        ) : null}

        {error ? (
          <Text accessibilityRole="alert" style={[STUDIO_TYPE.label, { color: palette.coral }]}>
            {error}
          </Text>
        ) : null}

        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
          <TactileButton label="Cancel" tone="surface" disabled={saving} onPress={onClose} />
          <TactileButton
            label={saving ? 'Saving...' : mode === 'create' ? 'Create Habit' : 'Save Changes'}
            tone="green"
            disabled={!draft.name.trim() || saving}
            onPress={() => void save()}
          />
        </View>
      </TactileCard>
    </V2ModalDialog>
  );
}
