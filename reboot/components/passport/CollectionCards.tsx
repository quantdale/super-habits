import React, { type ReactNode } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTextScale, useTightText } from '@/core/ui/useTextScale';
import { ProgressBar } from '@/reboot/components/TactileKit';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { STUDIO_LAYOUT, STUDIO_RADIUS, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { usePassportInk } from './usePassportInk';

/** Every state has its own icon and words, so none depends on color. */
export type CollectionState = 'earned' | 'radiant' | 'building' | 'locked';

const STATE_ICONS = {
  earned: 'checkmark-circle',
  radiant: 'star',
  building: 'hammer',
  locked: 'lock-closed-outline',
} as const;

const pointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null;

export function CollectionHeading({ title, note }: { title: string; note?: string }) {
  const { palette } = useWorldTheme();
  return (
    <View>
      <Text
        accessibilityRole="header"
        {...(Platform.OS === 'web' ? { 'aria-level': 2 } : null)}
        style={{ ...STUDIO_TYPE.section, color: palette.ink }}
      >
        {title}
      </Text>
      {note ? (
        <Text style={{ ...STUDIO_TYPE.label, fontWeight: '500', color: palette.inkSoft }}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

export function CollectionGrid({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: width < 680 ? -4 : -6 }}>
      {children}
    </View>
  );
}

function useCell(): {
  width: ViewStyle['width'];
  padding: number;
  roomy: boolean;
  slim: boolean;
} {
  const { width } = useWindowDimensions();
  const textScale = useTextScale();
  const roomy = width >= 680;
  let columns = width >= 1220 ? 6 : width >= 1100 ? 5 : roomy ? 4 : 3;
  if (textScale > 1) {
    // Names hold words as long as "Amphitheater". Give up columns before breaking one.
    const chrome =
      width >= STUDIO_LAYOUT.railBreakpoint
        ? STUDIO_LAYOUT.railWidth + STUDIO_LAYOUT.wideGutter * 2
        : STUDIO_LAYOUT.gutter * 2;
    const cell = roomy ? 102 * textScale + 42 : 88 * textScale + 26;
    columns = Math.max(1, Math.min(columns, Math.floor((width - chrome) / cell)));
  }
  return { width: `${100 / columns}%`, padding: roomy ? 6 : 4, roomy, slim: width < 350 };
}

/** One specimen in a collection. Without `onPress` it is a static, undiscovered slot. */
export function CollectionCard({
  label,
  mark,
  state,
  art,
  name,
  detail,
  caption,
  highlighted,
  onPress,
}: {
  label: string;
  mark: string;
  state: CollectionState;
  art: ReactNode;
  name: string;
  /** Secondary name, shown when the grid has room. The inspector always has it. */
  detail?: string;
  caption?: string;
  highlighted?: boolean;
  onPress?: () => void;
}) {
  const { palette } = useWorldTheme();
  const cell = useCell();
  const ink = usePassportInk();
  const stateColor =
    state === 'locked' ? palette.inkMuted : state === 'building' ? ink.today : ink.earned;

  const face = (
    <>
      <View
        style={{
          width: '100%',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 4,
        }}
      >
        <Text style={{ ...STUDIO_TYPE.label, fontSize: 12, lineHeight: 16, color: stateColor }}>
          {mark}
        </Text>
        <Ionicons name={STATE_ICONS[state]} size={14} color={stateColor} />
      </View>
      {art}
      <View
        style={[
          { alignSelf: 'stretch', alignItems: 'center', gap: 2, flex: 1 },
          // On the narrowest phones "Amphitheater" needs the card's side padding to stay whole.
          cell.slim ? { marginHorizontal: -5 } : null,
        ]}
      >
        <Text
          style={{
            ...STUDIO_TYPE.label,
            fontSize: cell.roomy ? 15 : 13,
            lineHeight: cell.roomy ? 19 : 17,
            color: state === 'locked' && !onPress ? palette.inkMuted : palette.ink,
            textAlign: 'center',
            maxWidth: '100%',
          }}
        >
          {name}
        </Text>
        {detail && cell.roomy ? (
          <Text
            style={{
              ...STUDIO_TYPE.label,
              fontSize: 12,
              lineHeight: 16,
              fontWeight: '500',
              color: palette.inkSoft,
              textAlign: 'center',
            }}
          >
            {detail}
          </Text>
        ) : null}
      </View>
      {caption ? (
        <Text
          style={{
            ...STUDIO_TYPE.label,
            fontSize: 12,
            lineHeight: 16,
            color: stateColor,
            textAlign: 'center',
          }}
        >
          {caption}
        </Text>
      ) : null}
    </>
  );

  const surface: ViewStyle = {
    flex: 1,
    minHeight: STUDIO_LAYOUT.target,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: cell.roomy ? 12 : 7,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: highlighted ? palette.ink : 'transparent',
    backgroundColor: state === 'locked' ? 'transparent' : palette.surface,
  };

  return (
    <View style={{ width: cell.width, padding: cell.padding }}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          style={[surface, pointer]}
        >
          {face}
        </Pressable>
      ) : (
        <View accessible accessibilityRole="text" accessibilityLabel={label} style={surface}>
          {face}
        </View>
      )}
    </View>
  );
}

/** The one item each collection leads with: what is being built or grown now. */
export function CurrentCard({
  label,
  art,
  overline,
  name,
  status,
  progress,
  color,
  onPress,
}: {
  label: string;
  art: ReactNode;
  overline: string;
  name: string;
  status: string;
  progress?: number;
  color: string;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const tight = useTightText();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        {
          flexDirection: tight ? 'column' : 'row',
          alignItems: tight ? 'flex-start' : 'center',
          gap: 16,
          padding: 16,
          borderRadius: STUDIO_RADIUS.card,
          backgroundColor: palette.surface,
        },
        pointer,
      ]}
    >
      {art}
      <View style={[tight ? { width: '100%' } : { flex: 1, minWidth: 0 }, { gap: 4 }]}>
        <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>{overline}</Text>
        <Text style={{ ...STUDIO_TYPE.section, lineHeight: 24, color: palette.ink }}>{name}</Text>
        {progress === undefined ? null : <ProgressBar ratio={progress} color={color} height={8} />}
        <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>{status}</Text>
      </View>
      {tight ? null : <Ionicons name="chevron-forward" size={18} color={palette.inkMuted} />}
    </Pressable>
  );
}

export type CollectionTab<Id extends string> = {
  id: Id;
  label: string;
  a11y: string;
  count: number;
  total: number;
  unit: string;
};

/** Collection navigation and the only place each collection's count is stated. */
export function CollectionTabs<Id extends string>({
  tabs,
  active,
  onSelect,
}: {
  tabs: readonly CollectionTab<Id>[];
  active: Id;
  onSelect: (id: Id) => void;
}) {
  const { palette } = useWorldTheme();
  const { width } = useWindowDimensions();
  const { playSound } = useRebootFX();
  const textScale = useTextScale();
  const tight = useTightText();
  const cell = width / textScale >= 680 ? '25%' : tight ? '100%' : '50%';

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Passport collections"
      style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}
    >
      {tabs.map((tab) => {
        const selected = tab.id === active;
        const ink = selected ? palette.onCta : palette.ink;
        return (
          <View key={tab.id} style={{ width: cell, padding: 4 }}>
            <Pressable
              accessibilityRole="tab"
              accessibilityLabel={tab.a11y}
              accessibilityState={{ selected }}
              aria-selected={selected}
              onPress={() => {
                playSound('tick');
                onSelect(tab.id);
              }}
              style={[
                {
                  gap: 2,
                  minHeight: 64,
                  justifyContent: 'center',
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 20,
                  backgroundColor: selected ? palette.cta : palette.fill,
                },
                pointer,
              ]}
            >
              <Text style={{ ...STUDIO_TYPE.name, color: ink }}>{tab.label}</Text>
              <Text style={{ ...STUDIO_TYPE.label, color: selected ? ink : palette.inkSoft }}>
                {tab.count} of {tab.total} {tab.unit}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
