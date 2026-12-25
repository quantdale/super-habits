import React, { useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pressedProps } from '@/reboot/components/pressedProps';
import type { StudioIconName } from '@/reboot/components/TactileKit';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { STUDIO_RADIUS, STUDIO_TYPE, clayControl, useWorldTheme } from '@/reboot/theme';
import { ExerciseThumb } from '@/reboot/workout/ExerciseThumb';
import { findExerciseDemoByName, type ExerciseDemoEntry } from '@/reboot/workout/exerciseLibrary';
import { Exercise3DCanvas } from '@/reboot/workout/studio3d/Exercise3DCanvas';

/**
 * The clay block with the moving figure. Text sits above the figure and `children` below it, and
 * the figure is sized to the room those leave.
 */
export function ExerciseStage({
  exercise,
  caption,
  title,
  titleId,
  action,
  place = 'center',
  canvas,
  style,
  children,
}: {
  /** Null for an exercise the user named that has no demo. */
  exercise: ExerciseDemoEntry | null;
  caption?: string;
  title?: string;
  /** Lets the title receive focus from code. */
  titleId?: string;
  /** Control in the top right corner. */
  action?: ReactNode;
  /** `right` stands the figure beside the title, `center` below it. */
  place?: 'right' | 'center';
  canvas?: Omit<React.ComponentProps<typeof Exercise3DCanvas>, 'exercise' | 'insets'>;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const { palette } = useWorldTheme();
  const [width, setWidth] = useState(0);
  const [head, setHead] = useState(76);
  const [foot, setFoot] = useState(20);
  const measure = (apply: (value: number) => void) => (event: LayoutChangeEvent) =>
    apply(Math.round(event.nativeEvent.layout.height));
  const insets = {
    left: place === 'right' ? Math.round(Math.max(96, width * 0.36)) : 24,
    right: place === 'right' ? 14 : 24,
    top: place === 'right' ? 58 : head + 4,
    bottom: foot + 6,
  };
  return (
    <View
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
      style={[
        {
          borderRadius: STUDIO_RADIUS.block,
          overflow: 'hidden',
          backgroundColor: palette.clay,
          justifyContent: 'space-between',
        },
        style,
      ]}
    >
      {exercise && width > 0 ? (
        <Exercise3DCanvas exercise={exercise} insets={insets} {...canvas} />
      ) : null}
      {exercise ? null : (
        <View
          aria-hidden
          pointerEvents="none"
          style={{
            position: 'absolute',
            ...insets,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="barbell-outline" size={96} color={palette.claySoft} />
        </View>
      )}
      <View
        pointerEvents="none"
        onLayout={measure(setHead)}
        style={{
          padding: 20,
          paddingBottom: 0,
          paddingRight: action ? 112 : 20,
        }}
      >
        {caption ? (
          <Text style={{ ...STUDIO_TYPE.label, color: palette.claySoft }}>{caption}</Text>
        ) : null}
        {title ? (
          <Text
            nativeID={titleId}
            accessibilityRole="header"
            {...(Platform.OS === 'web'
              ? ({ 'aria-level': 2, ...(titleId ? { tabIndex: -1 } : null) } as object)
              : null)}
            style={{
              ...STUDIO_TYPE.section,
              marginTop: 2,
              maxWidth: place === 'right' ? 160 : undefined,
              color: palette.clayInk,
            }}
          >
            {title}
          </Text>
        ) : null}
      </View>
      {action ? <View style={{ position: 'absolute', right: 12, top: 12 }}>{action}</View> : null}
      <View pointerEvents="box-none" onLayout={measure(setFoot)}>
        {children}
      </View>
    </View>
  );
}

/** Pill or round button on the clay block. */
export function ClayButton({
  icon,
  label,
  accessibilityLabel = label,
  pressed,
  onPress,
}: {
  icon?: StudioIconName;
  label?: string;
  accessibilityLabel?: string;
  /** Set for a button that stays on or off. */
  pressed?: boolean;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const quiet = clayControl(palette);
  const ink = pressed ? palette.onCta : palette.clayInk;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={pressed === undefined ? undefined : { selected: pressed }}
      {...(pressed === undefined ? null : pressedProps(pressed))}
      onPress={() => {
        playSound('tap');
        onPress();
      }}
      style={[
        {
          minHeight: 44,
          minWidth: 44,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingHorizontal: label ? 14 : 0,
          borderRadius: STUDIO_RADIUS.pill,
          backgroundColor: pressed ? palette.cta : quiet,
        },
        Platform.OS === 'web' ? { cursor: 'pointer', userSelect: 'none' } : null,
      ]}
    >
      {icon ? <Ionicons name={icon} size={19} color={ink} /> : null}
      {label ? <Text style={{ ...STUDIO_TYPE.label, color: ink }}>{label}</Text> : null}
    </Pressable>
  );
}

/** The routine's exercises as small pictures: which one is shown, and which are finished. */
export function ExerciseStrip({
  exercises,
  selectedId,
  isDone,
  onSelect,
}: {
  exercises: readonly { id: string; name: string }[];
  selectedId: string | null;
  isDone?: (id: string) => boolean;
  onSelect: (id: string) => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const quiet = clayControl(palette);
  const scrolls = exercises.length > 5;
  const buttons = exercises.map((exercise) => {
    const selected = exercise.id === selectedId;
    const done = isDone?.(exercise.id) ?? false;
    return (
      <Pressable
        key={exercise.id}
        accessibilityRole="button"
        accessibilityLabel={done ? `${exercise.name}, done` : exercise.name}
        accessibilityState={{ selected }}
        {...pressedProps(selected)}
        onPress={() => {
          playSound('tick');
          onSelect(exercise.id);
        }}
        style={[
          {
            flex: scrolls ? undefined : 1,
            width: scrolls ? 64 : undefined,
            maxWidth: 132,
            height: 58,
            borderRadius: STUDIO_RADIUS.control,
            borderWidth: 2,
            borderColor: selected ? palette.clayInk : 'transparent',
            backgroundColor: quiet,
            alignItems: 'center',
            justifyContent: 'center',
          },
          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
        ]}
      >
        <ExerciseThumb
          exercise={findExerciseDemoByName(exercise.name)}
          size={52}
          background="transparent"
        />
        {done ? (
          <View
            style={{
              position: 'absolute',
              right: 3,
              top: 3,
              width: 18,
              height: 18,
              borderRadius: 9,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: palette.cta,
            }}
          >
            <Ionicons name="checkmark" size={12} color={palette.onCta} />
          </View>
        ) : null}
      </Pressable>
    );
  });
  if (!scrolls) return <View style={{ flexDirection: 'row', gap: 8 }}>{buttons}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -16 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
    >
      {buttons}
    </ScrollView>
  );
}

/** One line of a list: picture, name, quiet detail, and an optional control of its own. */
export function MoveRow({
  exercise,
  icon,
  title,
  detail,
  accessibilityLabel,
  selected,
  trailing,
  last,
  onPress,
}: {
  exercise?: ExerciseDemoEntry | null;
  icon?: StudioIconName;
  title: string;
  detail?: string;
  accessibilityLabel?: string;
  selected?: boolean;
  trailing?: ReactNode;
  last?: boolean;
  onPress?: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const content = (
    <>
      <View
        style={{
          borderRadius: 19,
          borderWidth: 2,
          borderColor: selected ? palette.ink : 'transparent',
          padding: 1,
        }}
      >
        {icon ? (
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: palette.clay,
            }}
          >
            <Ionicons name={icon} size={24} color={palette.clayInk} />
          </View>
        ) : (
          <ExerciseThumb exercise={exercise ?? null} />
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>{title}</Text>
        {detail ? (
          <Text style={{ ...STUDIO_TYPE.label, fontWeight: '500', color: palette.inkSoft }}>
            {detail}
          </Text>
        ) : null}
      </View>
    </>
  );
  const inner: ViewStyle = {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  };
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 70,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: palette.border,
      }}
    >
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={selected === undefined ? undefined : { selected }}
          {...(selected === undefined ? null : pressedProps(selected))}
          onPress={() => {
            playSound('tap');
            onPress();
          }}
          style={[inner, Platform.OS === 'web' ? { cursor: 'pointer' } : null]}
        >
          {content}
        </Pressable>
      ) : (
        <View style={inner}>{content}</View>
      )}
      {trailing}
    </View>
  );
}
