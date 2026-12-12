import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { MODULE_TILES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { Text } from '@/core/ui/Text';
import {
  getActiveAiProfile,
  subscribeAiProfilesChanged,
  type AiProviderProfile,
} from './aiProfiles';
import { AssistantSurface } from './AssistantSurface';
import type { BatchExecutionContext } from './batchExecutor';

/**
 * Global BYOM Assistant launcher + dedicated conversation surface host (M4).
 *
 * - Off by default: when no active profile is configured, renders nothing
 *   (zero UI clutter, zero network requests).
 * - When configured, shows an accessible floating Assistant launcher button
 *   and hosts the responsive `AssistantSurface`.
 */
export function GlobalAssistantHost({
  visible,
  onOpen,
  onClose,
  onOpenSettings,
  bottomOffset = 88,
  executionContext,
}: {
  visible: boolean;
  onOpen: () => void;
  onClose: () => void;
  onOpenSettings: () => void;
  bottomOffset?: number;
  executionContext?: BatchExecutionContext;
}) {
  const { tokens } = useAppTheme();
  const [activeProfile, setActiveProfile] = useState<AiProviderProfile | null>(null);

  const refreshProfile = useCallback(async () => {
    try {
      const profile = await getActiveAiProfile();
      setActiveProfile(profile);
    } catch {
      setActiveProfile(null);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => refreshProfile());
    return subscribeAiProfilesChanged(() => {
      void refreshProfile();
    });
  }, [refreshProfile]);

  return (
    <>
      {activeProfile && !visible ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            right: 16,
            bottom: bottomOffset,
            zIndex: 25,
          }}
        >
          <Pressable
            onPress={onOpen}
            accessibilityRole="button"
            accessibilityLabel="Open AI Assistant"
            className="flex-row items-center gap-2 rounded-full border px-4 py-2.5"
            style={{
              minHeight: 44,
              backgroundColor: MODULE_TILES.assistant.tile,
              borderColor: tokens.border,
              shadowColor: '#000',
              shadowOpacity: 0.16,
              shadowRadius: 8,
              elevation: 4,
            }}
          >
            <MaterialIcons name="auto-awesome" size={18} color={MODULE_TILES.assistant.ink} />
            <Text
              variant="caption"
              className="font-bold"
              style={{ color: MODULE_TILES.assistant.ink }}
            >
              Assistant
            </Text>
          </Pressable>
        </View>
      ) : null}

      <AssistantSurface
        visible={visible}
        onRequestClose={onClose}
        onOpenSettings={onOpenSettings}
        executionContext={executionContext}
      />
    </>
  );
}
