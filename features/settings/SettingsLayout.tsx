import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import { useAppNavigation, type SettingsTarget } from '@/core/providers/navigationContext';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, size, spacing } from '@/core/theme/designTokens';
import { Screen } from '@/core/ui/Screen';
import { Text } from '@/core/ui/Text';
import { useAndroidKeyboardHeight } from '@/core/ui/useAndroidKeyboardHeight';
import { useTightText } from '@/core/ui/useTextScale';

const SECTIONS = [
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'accessibility', label: 'Accessibility', icon: 'accessibility-new' },
  { id: 'backup', label: 'Portable backup', icon: 'save-alt' },
  { id: 'defaults', label: 'Module defaults', icon: 'tune' },
  { id: 'assistant', label: 'Assistant', icon: 'auto-awesome' },
  { id: 'about', label: 'About', icon: 'info-outline' },
] as const;

const DEFAULTS = [
  { id: 'reminders', label: 'Reminders' },
  { id: 'focus', label: 'Focus' },
  { id: 'workout', label: 'Workout' },
  { id: 'nutrition', label: 'Nutrition' },
] as const satisfies readonly { id: SettingsTarget; label: string }[];

type Section = (typeof SECTIONS)[number]['id'];
type ModuleDefault = (typeof DEFAULTS)[number]['id'];
type Destination = Section | ModuleDefault;

const isSection = (id: string): id is Section => SECTIONS.some((section) => section.id === id);

/** Keep forms mounted across jumps: changing sections must not discard drafts or import previews. */
export function SettingsLayout({
  content,
  onRequestClose,
}: {
  content: Record<Exclude<Section, 'defaults'> | ModuleDefault, ReactNode>;
  onRequestClose: () => void;
}) {
  const { tokens } = useAppTheme();
  const { activeDestination, settingsTarget } = useAppNavigation();
  const landing = activeDestination === 'assistant' ? 'assistant' : settingsTarget;
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const keyboardHeight = useAndroidKeyboardHeight();
  const tight = useTightText();
  const scroll = useRef<ScrollView>(null);
  const offsets = useRef<Partial<Record<Destination, number>>>({});
  const [showIndexLink, setShowIndexLink] = useState(false);
  const [current, setCurrent] = useState<Section>('appearance');

  const jump = useCallback((id: Destination | 'index') => {
    if (isSection(id)) setCurrent(id);
    if (Platform.OS === 'web') {
      const group = document.getElementById(`settings-${id}`);
      const target = group?.querySelector<HTMLElement>('[role="heading"], [role="button"]');
      if (target) {
        if (target.getAttribute('role') === 'heading') target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
      group?.scrollIntoView({ block: 'start' });
    } else {
      scroll.current?.scrollTo({
        y: id === 'index' ? 0 : (offsets.current[id] ?? 0),
        animated: false,
      });
    }
  }, []);

  useEffect(() => {
    if (!landing) return;
    const frame = requestAnimationFrame(() => jump(landing));
    return () => cancelAnimationFrame(frame);
  }, [landing, jump]);

  const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    if (!wide) {
      setShowIndexLink(contentOffset.y > spacing.lg);
      return;
    }
    // The last groups are too short to reach the top, so keep a jump target there.
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 1) return;
    const passed = SECTIONS.filter(({ id }) => (offsets.current[id] ?? 0) <= contentOffset.y + 80);
    setCurrent(passed.at(-1)?.id ?? 'appearance');
  };

  const index = (
    <View
      nativeID="settings-index"
      className="flex-row flex-wrap"
      style={{ backgroundColor: tokens.surface, borderRadius: radius.md, padding: spacing.sm }}
    >
      {SECTIONS.map(({ id, label, icon }) => {
        const selected = wide && current === id;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`Go to ${label}`}
            aria-current={selected ? 'true' : undefined}
            onPress={() => jump(id)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              paddingHorizontal: spacing.sm,
              width: wide || tight ? '100%' : '50%',
              minHeight: size.touchTargetMin,
              borderRadius: radius.sm,
              backgroundColor: selected ? tokens.surfaceActive : 'transparent',
            }}
          >
            <MaterialIcons
              name={icon}
              size={20}
              color={selected ? tokens.text : tokens.textMuted}
            />
            <Text variant="label" className="min-w-0 flex-1 font-bold">
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const block = (id: Destination, children: ReactNode) => (
    <View
      key={id}
      nativeID={`settings-${id}`}
      onLayout={({ nativeEvent }) => {
        offsets.current[id] = nativeEvent.layout.y;
      }}
      style={{ paddingTop: spacing.sm }}
    >
      {children}
    </View>
  );

  const moduleLinks = (
    <View className="mb-4">
      <Text
        accessibilityRole="header"
        {...(Platform.OS === 'web' ? { 'aria-level': 2 } : null)}
        variant="titleMd"
      >
        Module defaults
      </Text>
      <View className="mt-2 flex-row flex-wrap gap-2">
        {DEFAULTS.map(({ id, label }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`Go to ${label} defaults`}
            onPress={() => jump(id)}
            className="flex-row items-center gap-1 px-3"
            style={{
              minHeight: size.touchTargetMin,
              backgroundColor: tokens.surface,
              borderRadius: radius.sm,
            }}
          >
            <Text variant="label">{label}</Text>
            <MaterialIcons name="arrow-downward" size={16} color={tokens.textMuted} />
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <Screen padded={false} contentMaxWidth={1000}>
      <View
        className="flex-row items-center gap-3 px-4 py-2"
        style={tight ? { flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 0 } : null}
      >
        <Text
          accessibilityRole="header"
          variant="titleLg"
          // Its own line at enlarged text, so Sections never pushes Close off the screen.
          style={tight ? { width: '100%' } : { flex: 1 }}
        >
          Settings
        </Text>
        {!wide && (showIndexLink || tight) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings sections"
            onPress={() => jump('index')}
            className="flex-row items-center gap-1 px-1"
            style={{ minHeight: size.touchTargetMin }}
          >
            {tight ? null : <MaterialIcons name="list" size={20} color={tokens.text} />}
            <Text variant="label">Sections</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close settings"
          onPress={onRequestClose}
          className="flex-row items-center justify-center gap-1 px-3"
          style={{
            backgroundColor: tokens.surface,
            minHeight: size.touchTargetMin,
            borderRadius: radius.md,
          }}
        >
          {tight ? null : <MaterialIcons name="close" size={18} color={tokens.text} />}
          <Text variant="bodyMd" className="font-bold">
            Close
          </Text>
        </Pressable>
      </View>
      <View className="flex-1 flex-row" style={{ paddingBottom: keyboardHeight }}>
        {wide ? (
          <ScrollView
            style={{ width: 292, flexGrow: 0 }}
            contentContainerStyle={{ padding: spacing.lg }}
          >
            {index}
          </ScrollView>
        ) : null}
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xl }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
          automaticallyAdjustKeyboardInsets
          onScroll={handleScroll}
          scrollEventThrottle={80}
        >
          {!wide ? <View className="mb-3">{index}</View> : null}
          {SECTIONS.map(({ id }) =>
            id === 'defaults'
              ? [
                  block(id, moduleLinks),
                  ...DEFAULTS.map((item) => block(item.id, content[item.id])),
                ]
              : block(id, content[id]),
          )}
        </ScrollView>
      </View>
    </Screen>
  );
}
