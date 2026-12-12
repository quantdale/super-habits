import { Pressable, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { MODULE_TILES } from '@/constants/sectionColors';
import { useActiveSessions } from '@/core/providers/activeSessionContext';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { Text } from '@/core/ui/Text';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Persistent cross-module mini-session bar docked cleanly above the mobile
 * bottom navigation or at the bottom of the desktop workspace pane whenever
 * Focus or Workout has a canonical active session and the user is viewing
 * another destination.
 */
export function ActiveSessionMiniBar() {
  const { activeFocus, activeWorkout, toggleFocusPause } = useActiveSessions();
  const { activeDestination, setActiveDestination } = useAppNavigation();

  const showFocus = activeFocus != null && activeDestination !== 'pomodoro';
  const showWorkout = activeWorkout != null && activeDestination !== 'workout';

  if (!showFocus && !showWorkout) return null;

  return (
    <View style={{ gap: 6 }}>
      {showFocus && activeFocus ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: '#302642',
            borderWidth: 1,
            borderColor: '#4E3F6B',
            borderRadius: 13,
            paddingHorizontal: 10,
            paddingVertical: 8,
            minHeight: 52,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Return to active ${activeFocus.label}: ${formatClock(activeFocus.remainingSeconds)}`}
            onPress={() => setActiveDestination('pomodoro')}
            style={({ pressed }) => ({
              flex: 1,
              minWidth: 0,
              minHeight: 44,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              opacity: pressed ? 0.9 : 1,
            })}
          >
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                backgroundColor: 'rgba(222, 208, 250, 0.16)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MaterialIcons name="timer" size={18} color={MODULE_TILES.focus.tile} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="caption" style={{ color: '#D4C5E9', fontSize: 11 }} numberOfLines={1}>
                {activeFocus.label} · {activeFocus.paused ? 'Paused' : 'In progress'}
              </Text>
              <Text
                variant="label"
                style={{
                  color: '#F8EFFF',
                  fontSize: 15,
                  fontWeight: '800',
                  fontVariant: ['tabular-nums'],
                }}
              >
                {formatClock(activeFocus.remainingSeconds)}
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={activeFocus.paused ? 'Resume focus session' : 'Pause focus session'}
            onPress={() => void toggleFocusPause()}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 10,
              backgroundColor: 'rgba(222, 208, 250, 0.22)',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <MaterialIcons
              name={activeFocus.paused ? 'play-arrow' : 'pause'}
              size={20}
              color="#F8EFFF"
            />
          </Pressable>
        </View>
      ) : null}

      {showWorkout && activeWorkout ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Return to active workout ${activeWorkout.routineName}: ${activeWorkout.completedSets} of ${activeWorkout.totalSets} sets`}
          onPress={() => setActiveDestination('workout')}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: '#3E2B23',
            borderWidth: 1,
            borderColor: '#69473A',
            borderRadius: 13,
            paddingHorizontal: 12,
            paddingVertical: 10,
            minHeight: 48,
            opacity: pressed ? 0.92 : 1,
          })}
        >
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              backgroundColor: 'rgba(255, 201, 175, 0.16)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="fitness-center" size={18} color={MODULE_TILES.workout.tile} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="caption" style={{ color: '#F0C7B5', fontSize: 11 }} numberOfLines={1}>
              {activeWorkout.routineName} · In progress
            </Text>
            <Text
              variant="label"
              style={{
                color: '#FFF3EC',
                fontSize: 15,
                fontWeight: '800',
                fontVariant: ['tabular-nums'],
              }}
            >
              {activeWorkout.completedSets} / {activeWorkout.totalSets} sets
            </Text>
          </View>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              backgroundColor: 'rgba(255, 255, 255, 0.14)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="north-east" size={17} color="#FFF3EC" />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}
