import React, { useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppNavigation } from '@/core/providers/navigationContext';
import {
  formatFocusAmount,
  formatFocusClock,
  isLongFocusOvertime,
} from '@/features/pomodoro/pomodoro.domain';
import { useTextScale, useTightText } from '@/core/ui/useTextScale';
import { timestampToLocalDateKey } from '@/lib/time';
import { STUDIO_LAYOUT, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootSession, type FocusSoundscapeId } from '@/reboot/store/useRebootSession';
import { useRebootFX } from '@/reboot/rebootFxContext';
import {
  LiveSoundBars,
  StudioHeader,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { pressedProps } from '@/reboot/components/pressedProps';
import { focusRowControl, rowNativeId } from '@/reboot/components/rowFocus';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { FocusDial } from '@/reboot/focus/FocusDial';
import { TaskPicker } from '@/reboot/focus/TaskPicker';
import { useSoundscape } from '@/reboot/focus/useSoundscape';

const PRESETS = [5, 15, 25, 50];
const MIN_MINUTES = 5;
const MAX_MINUTES = 120;

const SOUNDSCAPES: {
  id: FocusSoundscapeId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'silent', label: 'Off', icon: 'volume-mute' },
  { id: 'rain', label: 'Warm rain', icon: 'rainy' },
  { id: 'hum', label: 'Deep hum', icon: 'radio' },
  { id: 'vinyl', label: 'Cozy cafe', icon: 'cafe' },
];

// The stage is dark in every world, so its inks do not follow the palette.
const STAGE_INK = '#FFFFFF';
const STAGE_INK_SOFT = 'rgba(255,255,255,0.76)';
const STAGE_VOLT = '#CAF63A';
const STAGE_PRIMARY = { customColor: '#7C4DFF', customDeep: '#4E2BB8' };
const STAGE_CONTROL: ViewStyle = {
  minWidth: STUDIO_LAYOUT.target,
  minHeight: STUDIO_LAYOUT.target,
  paddingHorizontal: 14,
  borderRadius: 14,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  backgroundColor: 'rgba(255,255,255,0.09)',
  borderWidth: 1.5,
  borderColor: 'rgba(255,255,255,0.16)',
};

type ExtraRow = 'sound' | 'history';

const TIMER_ACTIONS = 'focus-timer-actions';

export function FocusObservatoryScreen() {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const { openSettings } = useAppNavigation();
  const data = useRebootData();
  const {
    focusPhase: phase,
    focusSaving: saving,
    focusDurationMin: durationMin,
    focusElapsedTotalSec: elapsedSec,
    focusTarget: target,
    focusNotice,
    focusSoundscape: soundscape,
    setFocusSoundscape,
    dispatchFocus,
    retryFocusRecovery,
  } = useRebootSession();
  const { width, height } = useWindowDimensions();
  const textScale = useTextScale();
  const tight = useTightText();
  const isWide = width / textScale >= 880;
  const isWeb = Platform.OS === 'web';

  const [dialog, setDialog] = useState<'tasks' | 'discard' | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);
  // Until someone opens or closes a row, only a wide idle screen has room for history.
  const [openRow, setOpenRow] = useState<ExtraRow | 'none' | null>(null);

  useSoundscape(soundscape);

  const idle = phase === 'idle';
  const running = phase === 'running';
  const live = running || phase === 'paused';
  const over = live && elapsedSec >= durationMin * 60;
  const longOver = live && isLongFocusOvertime(elapsedSec, durationMin);
  const expandedRow = openRow ?? (isWide && idle ? 'history' : 'none');

  const openTodos = data.todos.filter((todo) => !todo.completed);
  const targetIsOpen = target !== null && openTodos.some((todo) => todo.id === target.id);
  const recentSessions = data.pomodoroSessions
    .filter((session) => session.session_type === 'focus')
    .slice(0, 8);
  const sound = SOUNDSCAPES.find((option) => option.id === soundscape) ?? SOUNDSCAPES[0];

  // Leave the controls below the clock on screen before spending height on artwork.
  const chrome = (width >= STUDIO_LAYOUT.railBreakpoint ? 470 : 600) + (longOver ? 68 : 0);
  const dialSize = Math.round(Math.min(width - 120, 320, Math.max(172, height - chrome)));

  // Paused text names the same time as the dial, which counts down.
  const caption = over
    ? `${durationMin} min done, ${running ? 'still counting' : 'paused'}`
    : running
      ? `Running, ${durationMin} min session`
      : `Paused, ${formatFocusClock(durationMin * 60 - elapsedSec)} left`;
  const notice =
    focusNotice === 'kept'
      ? 'Your session is still going. Change its task here, or finish it first.'
      : focusNotice === 'background'
        ? `Your session kept counting. Total so far: ${formatFocusAmount(elapsedSec)}.`
        : null;

  const setMinutes = (minutes: number) => {
    playSound('tick');
    void dispatchFocus({ kind: 'preset', minutes });
  };
  const toggleRow = (row: ExtraRow) => {
    playSound('tap');
    setOpenRow(expandedRow === row ? 'none' : row);
  };

  const stepper = (delta: -5 | 5) => {
    const next =
      delta < 0
        ? Math.min(durationMin, Math.max(MIN_MINUTES, durationMin + delta))
        : Math.max(durationMin, Math.min(MAX_MINUTES, durationMin + delta));
    const disabled = next === durationMin;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${delta < 0 ? 'Decrease' : 'Increase'} focus duration by 5 minutes`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setMinutes(next)}
        style={[STAGE_CONTROL, { opacity: disabled ? 0.45 : 1 }]}
      >
        <Text style={[STUDIO_TYPE.label, { color: STAGE_INK }]}>
          {delta < 0 ? '−5 min' : '+5 min'}
        </Text>
      </Pressable>
    );
  };

  const secondary = {
    customColor: palette.darkStageCard,
    customDeep: 'rgba(255,255,255,0.24)',
  };
  const action = {
    size: 'lg',
    fullWidth: true,
    disabled: saving,
    style: tight ? null : { flex: 1 },
  } as const;
  // Leaves room for the amount beside Finish on a phone.
  const longAction = longOver ? ({ size: 'md' } as const) : null;
  const quietAction = (label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: saving }}
      disabled={saving}
      onPress={onPress}
      style={{ minHeight: STUDIO_LAYOUT.target, paddingHorizontal: 8, justifyContent: 'center' }}
    >
      <Text style={[STUDIO_TYPE.label, { color: STAGE_INK, textDecorationLine: 'underline' }]}>
        {label}
      </Text>
    </Pressable>
  );

  const attribution = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={target ? `Change task, now ${target.title}` : 'Choose a task'}
      disabled={saving || !(idle || live)}
      onPress={() => {
        playSound('tap');
        setDialog('tasks');
      }}
      style={{ width: '100%' }}
    >
      <View
        style={{
          minHeight: 44,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <Text style={[STUDIO_TYPE.label, { flexShrink: 1, color: '#C6B0FF' }]}>Focusing on</Text>
        <View style={[STAGE_CONTROL, { borderColor: 'rgba(169,139,255,0.55)' }]}>
          <Text style={[STUDIO_TYPE.label, { color: STAGE_INK }]}>
            {target ? 'Change' : 'Choose'}
          </Text>
        </View>
      </View>
      {/* Full width, so a long title is readable instead of cut beside the button. */}
      <Text
        numberOfLines={tight ? undefined : 4}
        style={[STUDIO_TYPE.section, { color: STAGE_INK }]}
      >
        {target?.title ?? 'No task linked'}
      </Text>
      {live && target && !targetIsOpen ? (
        <Text style={[STUDIO_TYPE.label, { color: STAGE_INK_SOFT }]}>
          No longer in your open tasks
        </Text>
      ) : null}
    </Pressable>
  );

  const durationControls = (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
        {stepper(-5)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Presets"
          aria-expanded={presetsOpen}
          onPress={() => {
            playSound('tap');
            setPresetsOpen(!presetsOpen);
          }}
          style={STAGE_CONTROL}
        >
          <Text style={[STUDIO_TYPE.label, { color: STAGE_INK }]}>Presets</Text>
          <Ionicons
            name={presetsOpen ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={STAGE_INK}
          />
        </Pressable>
        {stepper(5)}
      </View>
      {presetsOpen ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
          {PRESETS.map((minutes) => {
            const selected = minutes === durationMin;
            return (
              <Pressable
                key={minutes}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                {...pressedProps(selected)}
                onPress={() => setMinutes(minutes)}
                style={[
                  STAGE_CONTROL,
                  { paddingHorizontal: 10 },
                  selected
                    ? { backgroundColor: STAGE_PRIMARY.customColor, borderColor: '#D9CBFF' }
                    : null,
                ]}
              >
                <Text style={[STUDIO_TYPE.label, { color: STAGE_INK }]}>{minutes} min</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );

  const timer = (
    <>
      <FocusDial
        size={dialSize}
        elapsedSec={elapsedSec}
        durationMin={durationMin}
        dimmed={phase === 'paused'}
      />
      {live ? (
        <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 2 }}>
          <Text style={[STUDIO_TYPE.label, { color: over ? STAGE_VOLT : STAGE_INK_SOFT }]}>
            {caption}
          </Text>
          {notice ? (
            <Text style={[STUDIO_TYPE.label, { color: STAGE_INK, textAlign: 'center' }]}>
              {notice}
            </Text>
          ) : null}
        </View>
      ) : (
        durationControls
      )}

      <View
        nativeID={rowNativeId(TIMER_ACTIONS)}
        style={{
          flexDirection: tight ? 'column' : 'row',
          gap: 10,
          width: '100%',
          maxWidth: 420,
        }}
      >
        {live ? (
          <>
            <TactileButton
              {...action}
              {...(running || over ? secondary : STAGE_PRIMARY)}
              {...longAction}
              label={running ? 'Pause' : 'Resume'}
              icon={running ? 'pause' : 'play'}
              onPress={() => void dispatchFocus({ kind: running ? 'pause' : 'resume' })}
            />
            <TactileButton
              {...action}
              {...(over ? { tone: 'volt' as const } : running ? STAGE_PRIMARY : secondary)}
              {...longAction}
              style={tight ? null : { flex: longOver ? 1.3 : 1 }}
              label={
                saving ? 'Saving…' : longOver ? `Finish ${formatFocusAmount(elapsedSec)}` : 'Finish'
              }
              icon={longOver ? undefined : 'checkmark-circle'}
              onPress={() => void dispatchFocus({ kind: 'finish' })}
            />
          </>
        ) : (
          <TactileButton
            {...action}
            {...STAGE_PRIMARY}
            disabled={!idle || saving}
            label={saving ? 'Saving…' : 'Start'}
            icon="play"
            onPress={() => void dispatchFocus({ kind: 'engage' })}
          />
        )}
      </View>
      {longOver ? (
        <View style={{ width: '100%', maxWidth: 420 }}>
          <TactileButton
            {...secondary}
            size="md"
            fullWidth
            disabled={saving}
            label={`Finish with the planned ${formatFocusAmount(durationMin * 60)}`}
            onPress={() => void dispatchFocus({ kind: 'finish', plannedOnly: true })}
          />
        </View>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {live ? (
          quietAction('Discard session', () => setDialog('discard'))
        ) : (
          <>
            <Text style={[STUDIO_TYPE.label, { color: STAGE_INK_SOFT }]}>
              Done without the timer?
            </Text>
            {quietAction(`Log ${durationMin}m`, () => void dispatchFocus({ kind: 'manual' }))}
          </>
        )}
      </View>
    </>
  );

  const row = (props: {
    label: string;
    value: string;
    icon: keyof typeof Ionicons.glyphMap;
    expanded?: boolean;
    onPress: () => void;
    children?: React.ReactNode;
  }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${props.label}, ${props.value}`}
      aria-expanded={props.expanded}
      onPress={props.onPress}
      style={{
        minHeight: 52,
        paddingHorizontal: 16,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <Text style={[STUDIO_TYPE.body, { fontWeight: '700', color: palette.ink }]}>
        {props.label}
      </Text>
      {props.children}
      <Text style={[STUDIO_TYPE.label, { flex: 1, textAlign: 'right', color: palette.inkSoft }]}>
        {props.value}
      </Text>
      <Ionicons name={props.icon} size={18} color={palette.inkSoft} />
    </Pressable>
  );
  const disclosure = (id: ExtraRow) => ({
    expanded: expandedRow === id,
    icon: expandedRow === id ? ('chevron-up' as const) : ('chevron-down' as const),
    onPress: () => toggleRow(id),
  });
  const divider = { borderTopWidth: 1, borderTopColor: palette.border };

  const extras = (
    <TactileCard variant="raised" style={{ width: '100%' }}>
      {row({
        label: 'Soundscape',
        value: sound.label,
        ...disclosure('sound'),
        children:
          isWeb && soundscape !== 'silent' ? <LiveSoundBars active color={palette.violet} /> : null,
      })}
      {expandedRow === 'sound' ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 8 }}>
          {!isWeb ? (
            <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft }]}>
              Soundscapes play in the browser version only.
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SOUNDSCAPES.map((option) => {
              const selected = option.id === soundscape;
              const disabled = !isWeb && option.id !== 'silent';
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled }}
                  {...pressedProps(selected)}
                  disabled={disabled}
                  onPress={() => {
                    playSound('tap');
                    setFocusSoundscape(option.id);
                  }}
                  style={{
                    flexGrow: 1,
                    flexBasis: '45%',
                    minHeight: 48,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    paddingHorizontal: 12,
                    borderRadius: 14,
                    opacity: disabled ? 0.45 : 1,
                    backgroundColor: selected ? palette.violetSoft : palette.surfaceSubtle,
                    borderWidth: 1.5,
                    borderColor: selected ? palette.violet : 'transparent',
                  }}
                >
                  <Ionicons
                    name={option.icon}
                    size={18}
                    color={selected ? palette.violet : palette.inkSoft}
                  />
                  <Text style={[STUDIO_TYPE.label, { flexShrink: 1, color: palette.ink }]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
      <View style={divider}>
        {row({
          label: 'History',
          value: `${data.focusMinutesToday}m logged today`,
          ...disclosure('history'),
        })}
        {expandedRow === 'history' ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 12 }}>
            {recentSessions.length === 0 ? (
              <Text style={[STUDIO_TYPE.body, { color: palette.inkSoft }]}>
                Sessions you finish will appear here.
              </Text>
            ) : (
              recentSessions.map((session) => (
                <View key={session.id} style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[STUDIO_TYPE.body, { color: palette.ink }]}>
                      {session.linked_todo_title || 'Focus session'}
                    </Text>
                    <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft }]}>
                      {new Date(session.started_at).toLocaleString(undefined, {
                        ...(timestampToLocalDateKey(session.started_at) === data.todayKey
                          ? {}
                          : { month: 'short', day: 'numeric' }),
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                  <Text style={[STUDIO_TYPE.body, { fontWeight: '700', color: palette.violet }]}>
                    {Math.max(1, Math.round(session.duration_seconds / 60))}m
                  </Text>
                </View>
              ))
            )}
          </View>
        ) : null}
      </View>
      <View style={divider}>
        {row({
          label: 'Timer defaults',
          value: 'In Settings',
          icon: 'chevron-forward',
          onPress: () => openSettings('focus'),
        })}
      </View>
    </TactileCard>
  );

  return (
    <View>
      <StudioHeader title="Focus" />
      <View
        style={{
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'flex-start',
          gap: isWide ? 20 : 12,
        }}
      >
        <TactileCard
          variant="darkStage"
          style={{
            width: isWide ? undefined : '100%',
            flex: isWide ? 1.4 : undefined,
            padding: isWide ? 24 : 16,
            gap: 12,
            alignItems: 'center',
          }}
        >
          {attribution}
          {phase === 'error' ? (
            <View accessibilityRole="alert" style={{ alignItems: 'center', gap: 12, padding: 16 }}>
              <Text style={[STUDIO_TYPE.body, { color: STAGE_INK, textAlign: 'center' }]}>
                Your timer could not be read. Anything you started is still saved.
              </Text>
              <TactileButton label="Try again" {...STAGE_PRIMARY} onPress={retryFocusRecovery} />
            </View>
          ) : (
            timer
          )}
        </TactileCard>
        <View style={isWide ? { flex: 1 } : { width: '100%' }}>{extras}</View>
      </View>

      {dialog === 'tasks' ? (
        <TaskPicker
          todos={openTodos}
          selectedId={target?.id ?? null}
          live={live}
          onClose={() => setDialog(null)}
          onPick={(todo) => {
            playSound('tap');
            setDialog(null);
            void dispatchFocus({ kind: 'assign', todo });
          }}
        />
      ) : null}

      <V2ModalDialog
        visible={dialog === 'discard' && live}
        title="Discard this session?"
        scroll
        onClose={() => setDialog(null)}
      >
        <TactileCard variant="hero" style={{ width: '100%', maxWidth: 420, padding: 20, gap: 14 }}>
          <Text accessibilityRole="header" style={[STUDIO_TYPE.section, { color: palette.ink }]}>
            Discard this session?
          </Text>
          <Text style={[STUDIO_TYPE.body, { color: palette.inkSoft }]}>
            {formatFocusClock(elapsedSec)} of focus will not be logged.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <TactileButton label="Keep session" tone="surface" onPress={() => setDialog(null)} />
            <TactileButton
              label="Discard"
              tone="coral"
              onPress={() => {
                setDialog(null);
                // The button that opened this dialog leaves with the session, so go to Start.
                void dispatchFocus({ kind: 'discard' }).then(() =>
                  focusRowControl(TIMER_ACTIONS, 'Start'),
                );
              }}
            />
          </View>
        </TactileCard>
      </V2ModalDialog>
    </View>
  );
}
