import { Pressable, View, useWindowDimensions } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppNavigation, type AppDestination } from '@/core/providers/navigationContext';
import { useAppTheme } from '@/core/providers/themeContext';
import { Text } from '@/core/ui/Text';

type SupportingHeaderActionsProps = {
  /** Optional primary action rendered at the end (e.g. "+ Add" on Today, "+ Task" on To Do). */
  primaryAction?: {
    label: string;
    onPress: () => void;
    backgroundColor?: string;
    inkColor?: string;
    accessibilityLabel?: string;
  };
  /** Show compact icon shortcuts on desktop too (defaults to mobile/tablet `<1024px` where sidebar Personal nav isn't visible). */
  alwaysShowSupporting?: boolean;
};

/**
 * Universal header action cluster ensuring Momentum, AI Assistant, and Settings
 * remain directly discoverable from EVERY module on mobile/tablet without
 * requiring a return to Today, without a 7th bottom-bar item, and without
 * floating FABs (Amendment #5).
 */
export function SupportingHeaderActions({
  primaryAction,
  alwaysShowSupporting = false,
}: SupportingHeaderActionsProps) {
  const { width } = useWindowDimensions();
  const { tokens } = useAppTheme();
  const { activeDestination, setActiveDestination } = useAppNavigation();
  const isDesktopSidebar = width >= 1024;
  const isCompact = width < 420;
  const showSupporting = alwaysShowSupporting || !isDesktopSidebar;

  const iconButtonStyle = (dest: AppDestination) => {
    const active = activeDestination === dest;
    return {
      width: isCompact ? 38 : 40,
      height: isCompact ? 38 : 40,
      borderRadius: 11,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: active ? tokens.surfaceElevated : tokens.surface,
      borderWidth: 1,
      borderColor: active ? tokens.ring : tokens.border,
    };
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: isCompact ? 6 : 8 }}>
      {showSupporting ? (
        <>
          {activeDestination !== 'assistant' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open AI Assistant"
              onPress={() => setActiveDestination('assistant')}
              style={iconButtonStyle('assistant')}
            >
              <MaterialIcons name="auto-awesome" size={18} color={tokens.text} />
            </Pressable>
          ) : null}
          {activeDestination !== 'momentum' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open Momentum"
              onPress={() => setActiveDestination('momentum')}
              style={iconButtonStyle('momentum')}
            >
              <MaterialIcons name="emoji-events" size={18} color={tokens.text} />
            </Pressable>
          ) : null}
          {activeDestination !== 'settings' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open settings"
              onPress={() => setActiveDestination('settings')}
              style={iconButtonStyle('settings')}
            >
              <MaterialIcons name="settings" size={18} color={tokens.text} />
            </Pressable>
          ) : null}
        </>
      ) : null}

      {primaryAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={primaryAction.accessibilityLabel ?? primaryAction.label}
          onPress={primaryAction.onPress}
          style={({ pressed }) => ({
            minHeight: isCompact ? 38 : 40,
            paddingHorizontal: isCompact ? 11 : 14,
            borderRadius: 11,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            backgroundColor: primaryAction.backgroundColor ?? tokens.button,
            opacity: pressed ? 0.9 : 1,
          })}
        >
          <MaterialIcons name="add" size={18} color={primaryAction.inkColor ?? tokens.buttonText} />
          {!isCompact ? (
            <Text
              variant="label"
              style={{
                color: primaryAction.inkColor ?? tokens.buttonText,
                fontWeight: '800',
                fontSize: 13,
              }}
            >
              {primaryAction.label}
            </Text>
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}
