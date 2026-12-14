import React, { useMemo, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { STUDIO_ART } from '@/reboot/assets';
import {
  FilterChip,
  GlossyProgressBar,
  KickerLabel,
  StudioHeader,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import type { Todo, TodoPriority } from '@/core/db/types';

export function QuestBoardScreen({
  onLaunchFocus,
}: {
  onLaunchFocus: (todo: Todo) => void;
}) {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { playSound, triggerBurst, triggerMilestone } = useRebootFX();
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<TodoPriority>('normal');
  const [filter, setFilter] = useState<'open' | 'urgent' | 'done'>('open');

  const openTodos = useMemo(() => data.todos.filter((t) => !t.completed), [data.todos]);
  const urgentTodos = useMemo(() => openTodos.filter((t) => t.priority === 'urgent'), [openTodos]);
  const doneTodos = useMemo(() => data.todos.filter((t) => !!t.completed), [data.todos]);

  const visibleTodos =
    filter === 'open' ? openTodos : filter === 'urgent' ? urgentTodos : doneTodos;

  const questGoal = 3;
  const questProgress = Math.min(1, doneTodos.length / questGoal);

  const handleAdd = async () => {
    const clean = title.trim();
    if (!clean) return;
    setTitle('');
    setNotes('');
    await data.createTodo({ title: clean, priority, notes: notes.trim() || undefined });
    playSound('pop');
    triggerBurst({
      title: 'Task captured',
      subtitle: clean,
      xp: 5,
      color: priority === 'urgent' ? palette.coral : palette.blue,
    });
  };

  const handleToggle = async (todo: Todo) => {
    const prevDoneCount = doneTodos.length;
    const becomingDone = await data.flipTodo(todo);
    if (becomingDone) {
      if (prevDoneCount + 1 === questGoal) {
        triggerMilestone({
          title: 'Daily Quest Chest Unlocked!',
          subtitle: `You knocked out ${questGoal} key tasks today. Super clean execution!`,
          xp: 60,
          badgeKind: 'star',
          accentColor: palette.blue,
          ctaLabel: 'Claim +60 XP',
        });
      } else {
        playSound('combo');
        triggerBurst({
          title: 'Done & dusted!',
          subtitle: todo.title,
          xp: 20,
          color: palette.green,
          celebratePip: true,
        });
      }
    } else {
      playSound('tap');
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= openTodos.length) return;
    const ids = openTodos.map((t) => t.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    playSound('tap');
    await data.reorderTodos(ids);
  };

  const priorityMeta = (p: TodoPriority) => {
    if (p === 'urgent') return { label: 'Urgent', color: palette.coral, soft: palette.coralSoft, icon: 'flame' as const };
    if (p === 'low') return { label: 'Chill', color: palette.green, soft: palette.greenSoft, icon: 'leaf' as const };
    return { label: 'Focus', color: palette.blue, soft: palette.blueSoft, icon: 'flash' as const };
  };

  return (
    <View style={{ gap: 22 }}>
      <StudioHeader
        kicker="DAILY WORKSPACE"
        kickerColor={palette.blue}
        title="Tasks & Quests"
        squiggleColor={palette.coral}
        subtitle="Clear your head, claim your priorities, and launch straight into deep focus."
      />

      {/* TOP GRID: INLINE CAPTURE STUDIO + QUEST BANNER */}
      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 18 }}>
        {/* SUPERLIST INSTANT COMPOSER */}
        <TactileCard variant="raised" style={{ flex: 1.5, padding: 20, gap: 14 }}>
          <KickerLabel color={palette.blue}>INSTANT CAPTURE</KickerLabel>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              onSubmitEditing={() => void handleAdd()}
              placeholder="What do you want to finish today?"
              placeholderTextColor={palette.inkMuted}
              style={{
                flex: 1,
                fontFamily: DISPLAY_FONT,
                fontWeight: '700',
                fontSize: 18,
                color: palette.ink,
                backgroundColor: palette.surfaceSubtle,
                borderRadius: 16,
                paddingHorizontal: 16,
                paddingVertical: 13,
                borderWidth: 1.5,
                borderColor: palette.border,
              }}
            />
            <TactileButton
              label="Add"
              icon="add"
              tone={priority === 'urgent' ? 'coral' : priority === 'low' ? 'green' : 'blue'}
              size="lg"
              disabled={!title.trim()}
              onPress={() => void handleAdd()}
            />
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['urgent', 'normal', 'low'] as TodoPriority[]).map((p) => {
                const meta = priorityMeta(p);
                const active = priority === p;
                return (
                  <Pressable
                    key={p}
                    onPress={() => {
                      playSound('tap');
                      setPriority(p);
                    }}
                    style={[
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 999,
                        backgroundColor: active ? meta.color : meta.soft,
                      },
                      Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                    ]}
                  >
                    <Ionicons name={meta.icon} size={13} color={active ? '#FFFFFF' : meta.color} />
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '800',
                        fontSize: 12,
                        color: active ? '#FFFFFF' : meta.color,
                      }}
                    >
                      {meta.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional note or link..."
              placeholderTextColor={palette.inkMuted}
              style={{
                minWidth: 180,
                flex: 1,
                fontFamily: SANS_FONT,
                fontWeight: '500',
                fontSize: 13,
                color: palette.inkSoft,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            />
          </View>
        </TactileCard>

        {/* DAILY QUEST CHEST + BESPOKE DESK ART */}
        <TactileCard variant="raised" style={{ flex: 1, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View
            style={{
              width: 96,
              height: 96,
              borderRadius: 20,
              overflow: 'hidden',
              borderWidth: 1.5,
              borderColor: palette.border,
              backgroundColor: '#F6F2EA',
            }}
          >
            <Image source={STUDIO_ART.tasksDesk} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <KickerLabel color={palette.coral}>DAILY QUEST</KickerLabel>
            <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 18, color: palette.ink }}>
              {doneTodos.length >= questGoal ? 'Quest Complete! ✨' : `Finish ${questGoal} tasks`}
            </Text>
            <GlossyProgressBar ratio={questProgress} color={doneTodos.length >= questGoal ? palette.green : palette.coral} height={11} />
            <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 11, color: palette.inkMuted }}>
              {Math.min(doneTodos.length, questGoal)}/{questGoal} cleared • +60 XP bonus
            </Text>
          </View>
        </TactileCard>
      </View>

      {/* FILTER TABS */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <FilterChip label="Today" active={filter === 'open'} accent={palette.blue} count={openTodos.length} onPress={() => setFilter('open')} />
        <FilterChip label="Urgent" active={filter === 'urgent'} accent={palette.coral} count={urgentTodos.length} onPress={() => setFilter('urgent')} />
        <FilterChip label="Completed" active={filter === 'done'} accent={palette.green} count={doneTodos.length} onPress={() => setFilter('done')} />
      </View>

      {/* TASK LIST */}
      {visibleTodos.length === 0 ? (
        <TactileCard variant="inset" style={{ padding: 36, alignItems: 'center', gap: 10 }}>
          <Ionicons name="checkmark-done-circle" size={38} color={palette.green} />
          <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 20, color: palette.ink }}>
            {filter === 'done' ? 'No completed tasks yet today' : 'Crisp & clear!'}
          </Text>
          <Text style={{ fontFamily: SERIF_FONT, fontStyle: 'italic', fontSize: 15, color: palette.inkSoft }}>
            {filter === 'done'
              ? 'Check off your first task above to hear the celebratory pop.'
              : 'Your list is spotless. Capture your next spark above.'}
          </Text>
        </TactileCard>
      ) : (
        <View style={{ gap: 10 }}>
          {visibleTodos.map((todo, idx) => {
            const meta = priorityMeta(todo.priority);
            const isDone = !!todo.completed;
            return (
              <TactileCard
                key={todo.id}
                variant="raised"
                accentColor={isDone ? palette.green : undefined}
                style={{
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  opacity: isDone ? 0.78 : 1,
                }}
              >
                {/* Tactile Superlist Checkbox */}
                <Pressable
                  onPress={() => void handleToggle(todo)}
                  style={[
                    {
                      width: 30,
                      height: 30,
                      borderRadius: 10,
                      borderWidth: 2.5,
                      borderColor: isDone ? palette.green : meta.color,
                      backgroundColor: isDone ? palette.green : palette.surface,
                      borderBottomWidth: isDone ? 2.5 : 4,
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                  ]}
                >
                  {isDone ? <Ionicons name="checkmark" size={18} color="#FFFFFF" /> : null}
                </Pressable>

                {/* Title & Notes */}
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '700',
                        fontSize: 16,
                        color: isDone ? palette.inkMuted : palette.ink,
                        textDecorationLine: isDone ? 'line-through' : 'none',
                      }}
                    >
                      {todo.title}
                    </Text>
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: 99,
                        backgroundColor: meta.soft,
                      }}
                    >
                      <Text style={{ fontFamily: SANS_FONT, fontWeight: '800', fontSize: 10, color: meta.color }}>
                        {meta.label}
                      </Text>
                    </View>
                  </View>
                  {todo.notes ? (
                    <Text style={{ fontFamily: SANS_FONT, fontSize: 13, color: palette.inkSoft }} numberOfLines={1}>
                      {todo.notes}
                    </Text>
                  ) : null}
                </View>

                {/* Actions: Focus Launch, Reorder, Delete */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {!isDone ? (
                    <Pressable
                      onPress={() => {
                        playSound('tap');
                        onLaunchFocus(todo);
                      }}
                      style={[
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 5,
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                          borderRadius: 999,
                          backgroundColor: palette.violetSoft,
                        },
                        Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                      ]}
                    >
                      <Ionicons name="timer" size={14} color={palette.violet} />
                      <Text style={{ fontFamily: SANS_FONT, fontWeight: '800', fontSize: 12, color: palette.violet }}>
                        Focus
                      </Text>
                    </Pressable>
                  ) : null}

                  {filter === 'open' && openTodos.length > 1 ? (
                    <View style={{ flexDirection: 'row', gap: 2 }}>
                      <Pressable
                        onPress={() => void handleMove(idx, -1)}
                        disabled={idx === 0}
                        style={[
                          {
                            padding: 6,
                            opacity: idx === 0 ? 0.25 : 0.7,
                          },
                          Platform.OS === 'web' ? ({ cursor: idx === 0 ? 'default' : 'pointer' } as ViewStyle) : null,
                        ]}
                      >
                        <Ionicons name="chevron-up" size={16} color={palette.inkSoft} />
                      </Pressable>
                      <Pressable
                        onPress={() => void handleMove(idx, 1)}
                        disabled={idx === openTodos.length - 1}
                        style={[
                          {
                            padding: 6,
                            opacity: idx === openTodos.length - 1 ? 0.25 : 0.7,
                          },
                          Platform.OS === 'web'
                            ? ({ cursor: idx === openTodos.length - 1 ? 'default' : 'pointer' } as ViewStyle)
                            : null,
                        ]}
                      >
                        <Ionicons name="chevron-down" size={16} color={palette.inkSoft} />
                      </Pressable>
                    </View>
                  ) : null}

                  <Pressable
                    onPress={() => {
                      playSound('tap');
                      void data.deleteTodoById(todo.id);
                    }}
                    style={[
                      { padding: 7, borderRadius: 10 },
                      Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                    ]}
                  >
                    <Ionicons name="trash-outline" size={17} color={palette.inkMuted} />
                  </Pressable>
                </View>
              </TactileCard>
            );
          })}
        </View>
      )}
    </View>
  );
}
