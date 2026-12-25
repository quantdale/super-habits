import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTextScale } from '@/core/ui/useTextScale';
import { FilterChip, TactileButton } from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { sectionHeadingProps } from '@/reboot/components/rowFocus';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { STUDIO_TYPE, fieldStyle, useWorldTheme } from '@/reboot/theme';
import { ExerciseFormSheet } from '@/reboot/workout/ExerciseFormSheet';
import { ClayButton, ExerciseStage, MoveRow } from '@/reboot/workout/ExerciseStage';
import {
  DIFFICULTY_FILTERS,
  EQUIPMENT_FILTER_GROUPS,
  EXERCISE_LIBRARY,
  STYLE_FILTERS,
  filterExerciseLibrary,
  type BodyPartCategory,
  type ExerciseDemoEntry,
} from '@/reboot/workout/exerciseLibrary';
import {
  BODY_PART_NAMES,
  LIBRARY_HEADING_ID,
  plural,
  sentenceCase,
} from '@/reboot/workout/workoutModel';

const PAGE = 24;
const BODY_PARTS = Object.keys(BODY_PART_NAMES) as ('all' | BodyPartCategory)[];
const STAGE_HEIGHT = 268;
/** Below this height a stage that stays on screen would hide the list. */
const PINNED_MIN_HEIGHT = 740;

const NO_FILTERS = {
  equipmentGroup: 'all' as (typeof EQUIPMENT_FILTER_GROUPS)[number]['id'],
  difficulty: 'All' as (typeof DIFFICULTY_FILTERS)[number],
  trainingStyle: 'All' as (typeof STYLE_FILTERS)[number],
};

/** Every exercise, with search and filters. The figure on top shows the one that is chosen. */
export function LibraryPage({
  initial,
  paused,
  onBack,
  onAddToRoutine,
}: {
  initial: ExerciseDemoEntry;
  paused: boolean;
  onBack: () => void;
  onAddToRoutine: (exercise: ExerciseDemoEntry) => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const { width, height } = useWindowDimensions();
  const textScale = useTextScale();
  const [selected, setSelected] = useState(initial);
  const [form, setForm] = useState<ExerciseDemoEntry | null>(null);
  const [query, setQuery] = useState('');
  const [bodyPart, setBodyPart] = useState<'all' | BodyPartCategory>('all');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const found = useMemo(
    () => filterExerciseLibrary({ query, bodyPart, ...filters }),
    [query, bodyPart, filters],
  );
  const wide = width >= 1180;
  const pinned = Platform.OS === 'web' && height >= PINNED_MIN_HEIGHT && textScale <= 1.2;
  const filterCount = Object.values(filters).filter(
    (value) => value.toLowerCase() !== 'all',
  ).length;
  const position = found.findIndex((item) => item.id === selected.id);
  const change = (apply: () => void) => {
    apply();
    setShown(PAGE);
  };
  const clear = () =>
    change(() => {
      setQuery('');
      setBodyPart('all');
      setFilters(NO_FILTERS);
    });
  const step = (by: 1 | -1) => {
    const next = position < 0 ? 0 : (position + by + found.length) % found.length;
    setSelected(found[next] ?? selected);
  };
  const choose = (item: ExerciseDemoEntry) => {
    setSelected(item);
    // Once the figure has scrolled away, show the exercise where the user is.
    if (!pinned) setForm(item);
  };

  const stage = (
    <ExerciseStage
      exercise={selected}
      caption={BODY_PART_NAMES[selected.bodyPart]}
      title={selected.name}
      place="right"
      style={{ height: wide ? 440 : STAGE_HEIGHT }}
      canvas={{ playing: paused || form !== null ? false : undefined }}
      action={
        <ClayButton
          icon="bulb-outline"
          label="Form"
          accessibilityLabel={`Form guide for ${selected.name}`}
          onPress={() => setForm(selected)}
        />
      }
    >
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, paddingTop: 0 }}
      >
        <ClayButton
          icon="chevron-back"
          accessibilityLabel="Previous exercise"
          onPress={() => step(-1)}
        />
        <ClayButton
          icon="chevron-forward"
          accessibilityLabel="Next exercise"
          onPress={() => step(1)}
        />
        {position >= 0 ? (
          <Text
            style={{
              ...STUDIO_TYPE.label,
              fontVariant: ['tabular-nums'],
              color: palette.claySoft,
            }}
          >
            {position + 1} of {found.length}
          </Text>
        ) : null}
      </View>
    </ExerciseStage>
  );

  const group = <T extends string>(
    title: string,
    options: readonly { id: T; label: string }[],
    value: T,
    apply: (next: T) => void,
  ) => (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={{ ...STUDIO_TYPE.name, color: palette.ink }}>
        {title}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((option) => (
          <FilterChip
            key={option.id}
            choice
            label={option.label}
            active={value === option.id}
            onPress={() => change(() => apply(option.id))}
          />
        ))}
      </View>
    </View>
  );
  const sticky = pinned
    ? ({ position: 'sticky', top: wide ? 16 : 0, zIndex: 2 } as unknown as ViewStyle)
    : null;

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to routines"
          onPress={() => {
            playSound('tap');
            onBack();
          }}
          style={[
            { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
          ]}
        >
          <Ionicons name="chevron-back" size={24} color={palette.ink} />
        </Pressable>
        <Text
          {...sectionHeadingProps(LIBRARY_HEADING_ID)}
          style={{ ...STUDIO_TYPE.section, color: palette.ink }}
        >
          Exercise library
        </Text>
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 28 : 12 }}>
        <View style={[wide ? { width: 400, alignSelf: 'flex-start' } : null, sticky]}>
          {/* Rows scroll behind the pinned figure, never beside its round corners. */}
          <View style={pinned && !wide ? { backgroundColor: palette.bg, paddingBottom: 4 } : null}>
            {stage}
          </View>
        </View>

        <View style={{ flex: wide ? 1 : undefined, minWidth: 0, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <TextInput
                value={query}
                onChangeText={(text) => change(() => setQuery(text))}
                accessibilityLabel="Search exercises"
                placeholder={`Search ${EXERCISE_LIBRARY.length} exercises`}
                placeholderTextColor={palette.inkMuted}
                style={[fieldStyle(palette), { paddingLeft: 48, paddingRight: 48 }]}
              />
              <View
                pointerEvents="none"
                style={{ position: 'absolute', left: 16, alignSelf: 'flex-start' }}
              >
                <Ionicons name="search" size={20} color={palette.inkSoft} />
              </View>
              {query ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  onPress={() => change(() => setQuery(''))}
                  style={[
                    {
                      position: 'absolute',
                      right: 4,
                      width: 44,
                      height: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Ionicons name="close" size={20} color={palette.inkSoft} />
                </Pressable>
              ) : null}
            </View>
            <TactileButton
              icon="options-outline"
              label={filterCount > 0 ? String(filterCount) : undefined}
              accessibilityLabel={
                filterCount > 0 ? `Filters, ${filterCount} on` : 'Filter by equipment, level, style'
              }
              tone={filterCount > 0 ? 'ink' : 'surface'}
              style={{ minHeight: 52, minWidth: 52, borderRadius: 16 }}
              onPress={() => setFiltersOpen(true)}
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -16 }}
            contentContainerStyle={{ gap: 4, paddingHorizontal: 16 }}
          >
            {BODY_PARTS.map((id) => (
              <FilterChip
                key={id}
                label={BODY_PART_NAMES[id]}
                active={bodyPart === id}
                onPress={() => change(() => setBodyPart(id))}
              />
            ))}
          </ScrollView>

          {found.length === 0 ? (
            <View style={{ alignItems: 'flex-start', gap: 12, paddingVertical: 20 }}>
              <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>
                No exercise matches that.
              </Text>
              <TactileButton label="Clear search and filters" tone="surface" onPress={clear} />
            </View>
          ) : (
            <View>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  minHeight: 32,
                }}
              >
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}
                >
                  {plural(found.length, 'exercise')}
                </Text>
                {query || bodyPart !== 'all' || filterCount > 0 ? (
                  <TactileButton label="Clear" tone="ghost" size="sm" onPress={clear} />
                ) : null}
              </View>
              {found.slice(0, shown).map((item, index) => (
                <View
                  key={item.id}
                  style={
                    pinned && !wide
                      ? ({ scrollMarginTop: STAGE_HEIGHT + 16 } as unknown as ViewStyle)
                      : null
                  }
                >
                  <MoveRow
                    exercise={item}
                    title={item.name}
                    detail={`${sentenceCase(item.equipment)}, ${item.difficulty.toLowerCase()}`}
                    selected={item.id === selected.id}
                    last={index === Math.min(shown, found.length) - 1}
                    onPress={() => choose(item)}
                  />
                </View>
              ))}
              {found.length > shown ? (
                <View style={{ flexDirection: 'row', gap: 8, paddingTop: 12 }}>
                  <TactileButton
                    label={`Show ${Math.min(PAGE, found.length - shown)} more`}
                    tone="surface"
                    onPress={() => setShown(shown + PAGE)}
                  />
                  <TactileButton
                    label={`Show all ${found.length}`}
                    tone="ghost"
                    onPress={() => setShown(found.length)}
                  />
                </View>
              ) : null}
            </View>
          )}
        </View>
      </View>

      <V2ModalDialog
        visible={filtersOpen}
        title="Filters"
        onClose={() => setFiltersOpen(false)}
        header={
          <V2DialogHeader
            title="Filters"
            closeLabel="Close filters"
            onClose={() => setFiltersOpen(false)}
          />
        }
        footer={
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <TactileButton
              label="Clear"
              tone="surface"
              size="lg"
              disabled={filterCount === 0}
              onPress={() => change(() => setFilters(NO_FILTERS))}
            />
            <TactileButton
              label={`Show ${plural(found.length, 'exercise')}`}
              size="lg"
              style={{ flexGrow: 1 }}
              onPress={() => setFiltersOpen(false)}
            />
          </View>
        }
      >
        {group(
          'Equipment',
          EQUIPMENT_FILTER_GROUPS.map(({ id, label }) => ({
            id,
            label: id === 'all' ? 'Any' : sentenceCase(label),
          })),
          filters.equipmentGroup,
          (equipmentGroup) => setFilters((now) => ({ ...now, equipmentGroup })),
        )}
        {group(
          'Level',
          DIFFICULTY_FILTERS.map((id) => ({ id, label: id === 'All' ? 'Any' : id })),
          filters.difficulty,
          (difficulty) => setFilters((now) => ({ ...now, difficulty })),
        )}
        {group(
          'Style',
          STYLE_FILTERS.map((id) => ({ id, label: id === 'All' ? 'Any' : id })),
          filters.trainingStyle,
          (trainingStyle) => setFilters((now) => ({ ...now, trainingStyle })),
        )}
      </V2ModalDialog>

      <ExerciseFormSheet
        exercise={form}
        onSelect={(next) => {
          setForm(next);
          setSelected(next);
        }}
        onAddToRoutine={(item) => {
          setForm(null);
          onAddToRoutine(item);
        }}
        onClose={() => setForm(null)}
      />
    </View>
  );
}
