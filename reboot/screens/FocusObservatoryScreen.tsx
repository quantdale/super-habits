import React, { useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppNavigation } from '@/core/providers/navigationContext';
import {
  formatFocusAmount,
  formatFocusClock,
  isLongFocusOvertime,
} from '@/features/pomodoro/pomodoro.domain';
import { useTextScale, useTightText } from '@/core/ui/useTextScale';
import { timestampToLocalDateKey } from '@/lib/time';
import { STUDIO_LAYOUT, STUDIO_RADIUS, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootSession, type FocusSoundscapeId } from '@/reboot/store/useRebootSession';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { FilterChip, LiveSoundBars, TactileButton } from '@/reboot/components/TactileKit';
import { focusRowControl, rowNativeId } from '@/reboot/components/rowFocus';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { FocusSky, NIGHT } from '@/reboot/focus/FocusSky';
import { TaskPicker } from '@/reboot/focus/TaskPicker';
import { useSoundscape } from '@/reboot/focus/useSoundscape';

const PRESETS = [5, 15, 25, 50];
const MIN_MINUTES = 5;
const MAX_MINUTES = 120;

const SOUNDSCAPES: {
  id: FocusSoundscapeId;
  label: string;
}[] = [
  { id: 'silent', label: 'Off' },
  { id: 'rain', label: 'Warm rain' },
  { id: 'hum', label: 'Deep hum' },
  { id: 'vinyl', label: 'Cozy cafe' },
];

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

  // Leave the controls below the scene on screen before spending height on artwork.
  const chrome = (width >= STUDIO_LAYOUT.railBreakpoint ? 290 : 352) + (longOver ? 60 : 0);
  const skyHeight = Math.round(Math.max(312, Math.min(isWide ? 520 : 440, height - chrome)));

  // Paused text names the same time as the dial, which counts down.
  const caption = !live
    ? 'Ready when you are'
    : over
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
    return (
      <TactileButton
        icon={delta < 0 ? 'remove' : 'add'}
        accessibilityLabel={`${delta < 0 ? 'Decrease' : 'Increase'} focus duration by 5 minutes`}
        tone="surface"
        size="sm"
        disabled={next === durationMin}
        onPress={() => setMinutes(next)}
      />
    );
  };

  const action = {
    size: 'xl',
    fullWidth: true,
    disabled: saving,
    style: tight ? null : { flex: 1 },
  } as const;
  const quietAction = (label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: saving }}
      disabled={saving}
      onPress={onPress}
      style={{ minHeight: STUDIO_LAYOUT.target, paddingHorizontal: 6, justifyContent: 'center' }}
    >
      <Text style={[STUDIO_TYPE.label, { color: palette.ink, textDecorationLine: 'underline' }]}>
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
      style={{
        flexDirection: 'row',
        flexWrap: tight ? 'wrap' : 'nowrap',
        alignItems: 'flex-start',
        gap: 12,
      }}
    >
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: tight ? '100%' : 0, gap: 2 }}>
        <Text style={[STUDIO_TYPE.label, { color: NIGHT.soft }]}>Focusing on</Text>
        <Text
          numberOfLines={tight ? undefined : 3}
          style={[STUDIO_TYPE.section, { lineHeight: 25, color: NIGHT.ink }]}
        >
          {target?.title ?? 'Anything you like'}
        </Text>
        {live && target && !targetIsOpen ? (
          <Text style={[STUDIO_TYPE.label, { color: NIGHT.soft }]}>
            No longer in your open tasks
          </Text>
        ) : null}
      </View>
      <View
        style={{
          minHeight: STUDIO_LAYOUT.target,
          justifyContent: 'center',
          paddingHorizontal: 16,
          borderRadius: STUDIO_RADIUS.pill,
          backgroundColor: NIGHT.control,
        }}
      >
        <Text style={[STUDIO_TYPE.label, { color: NIGHT.ink }]}>
          {target ? 'Change' : 'Choose task'}
        </Text>
      </View>
    </Pressable>
  );

  const durationControls = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
      {stepper(-5)}
      {PRESETS.map((minutes) => (
        <FilterChip
          key={minutes}
          choice
          label={`${minutes}`}
          accessibilityLabel={`${minutes} minutes`}
          active={minutes === durationMin}
          onPress={() => setMinutes(minutes)}
        />
      ))}
      {stepper(5)}
    </View>
  );

  const timer = (
    <>
      {notice ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[STUDIO_TYPE.label, { color: palette.ink, textAlign: 'center' }]}
        >
          {notice}
        </Text>
      ) : null}
      {live ? null : durationControls}
      <View
        nativeID={rowNativeId(TIMER_ACTIONS)}
        style={{ flexDirection: tight ? 'column' : 'row', gap: 10, width: '100%' }}
      >
        {live ? (
          <>
            <TactileButton
              {...action}
              tone={running || over ? 'surface' : 'ink'}
              label={running ? 'Pause' : 'Resume'}
              icon={running ? 'pause' : 'play'}
              onPress={() => void dispatchFocus({ kind: running ? 'pause' : 'resume' })}
            />
            <TactileButton
              {...action}
              tone={running || over ? 'ink' : 'surface'}
              style={tight ? null : { flex: longOver ? 1.3 : 1 }}
              label={
                saving ? 'Saving…' : longOver ? `Finish ${formatFocusAmount(elapsedSec)}` : 'Finish'
              }
              icon={longOver ? undefined : 'checkmark'}
              onPress={() => void dispatchFocus({ kind: 'finish' })}
            />
          </>
        ) : (
          <TactileButton
            {...action}
            disabled={!idle || saving}
            label={saving ? 'Saving…' : 'Start'}
            icon="play"
            onPress={() => void dispatchFocus({ kind: 'engage' })}
          />
        )}
      </View>
      {longOver ? (
        <TactileButton
          tone="surface"
          fullWidth
          disabled={saving}
          label={`Finish with the planned ${formatFocusAmount(durationMin * 60)}`}
          onPress={() => void dispatchFocus({ kind: 'finish', plannedOnly: true })}
        />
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
            <Text style={[STUDIO_TYPE.label, { fontWeight: '500', color: palette.inkSoft }]}>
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
        minHeight: 60,
        paddingHorizontal: 4,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <Text style={[STUDIO_TYPE.name, { color: palette.ink }]}>{props.label}</Text>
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
  const divider = { borderBottomWidth: 1, borderBottomColor: palette.border };

  const extras = (
    <View>
      <View style={divider}>
        {row({
          label: 'Soundscape',
          value: sound.label,
          ...disclosure('sound'),
          children:
            isWeb && soundscape !== 'silent' ? <LiveSoundBars active color={palette.ink} /> : null,
        })}
        {expandedRow === 'sound' ? (
          <View style={{ paddingHorizontal: 4, paddingBottom: 18, gap: 8 }}>
            {!isWeb ? (
              <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft }]}>
                Soundscapes play in the browser version only.
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SOUNDSCAPES.map((option) => (
                <FilterChip
                  key={option.id}
                  choice
                  label={option.label}
                  active={option.id === soundscape}
                  disabled={!isWeb && option.id !== 'silent'}
                  onPress={() => setFocusSoundscape(option.id)}
                />
              ))}
            </View>
          </View>
        ) : null}
      </View>
      <View style={divider}>
        {row({
          label: 'History',
          value: `${data.focusMinutesToday}m logged today`,
          ...disclosure('history'),
        })}
        {expandedRow === 'history' ? (
          <View style={{ paddingHorizontal: 4, paddingBottom: 18, gap: 14 }}>
            {recentSessions.length === 0 ? (
              <Text style={[STUDIO_TYPE.body, { color: palette.inkSoft }]}>
                Sessions you finish will appear here.
              </Text>
            ) : (
              recentSessions.map((session) => (
                <View key={session.id} style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[STUDIO_TYPE.name, { color: palette.ink }]}>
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
                  <Text style={[STUDIO_TYPE.name, { color: palette.ink }]}>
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
    </View>
  );

  return (
    <View>
      <View
        style={{
          flexDirection: isWide ? 'row' : 'column',
          alignItems: isWide ? 'flex-start' : 'stretch',
          gap: isWide ? 32 : 12,
        }}
      >
        <View style={{ flex: isWide ? 1.4 : undefined, minWidth: 0, gap: 12 }}>
          <FocusSky
            height={skyHeight}
            elapsedSec={elapsedSec}
            durationMin={durationMin}
            dimmed={phase === 'paused'}
            caption={caption}
          >
            {attribution}
          </FocusSky>
          {phase === 'error' ? (
            <View accessibilityRole="alert" style={{ gap: 12, padding: 4 }}>
              <Text style={[STUDIO_TYPE.body, { color: palette.ink }]}>
                Your timer could not be read. Anything you started is still saved.
              </Text>
              <TactileButton label="Try again" onPress={retryFocusRecovery} />
            </View>
          ) : (
            timer
          )}
        </View>
        <View style={isWide ? { flex: 1, minWidth: 0 } : null}>{extras}</View>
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
        maxWidth={440}
        onClose={() => setDialog(null)}
        header={
          <V2DialogHeader
            title="Discard this session?"
            closeLabel="Close discard session"
            onClose={() => setDialog(null)}
          />
        }
        footer={
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10 }}
          >
            <TactileButton label="Keep session" tone="surface" onPress={() => setDialog(null)} />
            <TactileButton
              label="Discard"
              tone="danger"
              onPress={() => {
                setDialog(null);
                // The button that opened this dialog leaves with the session, so go to Start.
                void dispatchFocus({ kind: 'discard' }).then(() =>
                  focusRowControl(TIMER_ACTIONS, 'Start'),
                );
              }}
            />
          </View>
        }
      >
        <Text style={[STUDIO_TYPE.body, { color: palette.inkSoft }]}>
          {formatFocusClock(elapsedSec)} of focus will not be logged.
        </Text>
      </V2ModalDialog>
    </View>
  );
}
