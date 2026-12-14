import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { Todo, TodoPriority } from '@/core/db/types';
import { WORLD_ART } from '@/reboot/assets';
import {
  ChipPill,
  ClayButton,
  ClayCard,
  WorldHeroBanner,
} from '@/reboot/components/ClayPrimitives';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, useWorldTheme } from '@/reboot/theme';

export function QuestBoardScreen({ onFocusTodo }: { onFocusTodo: (todo: Todo) => void }) {
  const { palette } = useWorldTheme();
  const { triggerBurst, playSound } = useRebootFX();
  const data = useRebootData();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TodoPriority>('normal');
  const [filter, setFilter] = useState<'active' | 'urgent' | 'done'>('active');

  const priorityMeta = (p: TodoPriority) => {
    if (p === 'urgent') return { color: palette.coral, dark: palette.coralDark, label: '🔥 Urgent' };
    if (p === 'low') return { color: palette.mint, dark: palette.mintDark, label: '🌿 Chill' };
    return { color: palette.sky, dark: palette.skyDark, label: '⚡ Focus' };
  };

  const filteredTodos = useMemo(() => {
    if (filter === 'done') return data.todos.filter((t) => t.completed === 1);
    if (filter === 'urgent') return data.todos.filter((t) => t.completed === 0 && t.priority === 'urgent');
    return data.todos.filter((t) => t.completed === 0);
  }, [data.todos, filter]);

  const activeCount = useMemo(() => data.todos.filter((t) => t.completed === 0).length, [data.todos]);
  const doneCount = useMemo(() => data.todos.filter((t) => t.completed === 1).length, [data.todos]);

  const handleLaunchQuest = async () => {
    if (!title.trim()) return;
    const text = title.trim();
    setTitle('');
    await data.createTodo({ title: text, priority });
    triggerBurst({
      title: 'Quest Ticket Issued!',
      subtitle: text,
      xp: 5,
      color: priorityMeta(priority).color,
    });
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: isWide ? 28 : 16,
        paddingTop: 12,
        paddingBottom: 132,
        maxWidth: 1240,
        width: '100%',
        alignSelf: 'center',
        gap: 20,
      }}
    >
      <WorldHeroBanner
        image={WORLD_ART.worldTodos}
        eyebrow="🎟️ QUEST DESK"
        title="Turn today’s list into tiny wins."
        subtitle={`${activeCount} active quests on your desk · ${doneCount} stamped complete`}
        accentColor={palette.sky}
      />

      {/* QUICK-FIRE TICKET COMPOSER */}
      <ClayCard style={{ padding: 18, gap: 14 }}>
        <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 12 }}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            onSubmitEditing={() => void handleLaunchQuest()}
            placeholder="Write a new quest ticket & hit Enter..."
            placeholderTextColor={palette.inkMuted}
            style={{
              flex: 1,
              backgroundColor: palette.surfaceAlt,
              borderRadius: 20,
              paddingHorizontal: 18,
              paddingVertical: 14,
              fontSize: 16,
              fontWeight: '700',
              color: palette.ink,
              borderWidth: 2,
              borderColor: palette.surfaceBorder,
            }}
          />
          <ClayButton
            label="Issue Quest"
            icon="confirmation-number"
            color={priorityMeta(priority).color}
            shadowColor={priorityMeta(priority).dark}
            disabled={!title.trim()}
            onPress={() => void handleLaunchQuest()}
          />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {(['urgent', 'normal', 'low'] as TodoPriority[]).map((p) => {
              const m = priorityMeta(p);
              return (
                <ChipPill
                  key={p}
                  label={m.label}
                  active={priority === p}
                  color={m.color}
                  onPress={() => setPriority(p)}
                />
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <ChipPill
              label={`Active (${activeCount})`}
              active={filter === 'active'}
              color={palette.sky}
              onPress={() => setFilter('active')}
            />
            <ChipPill
              label="Urgent"
              emoji="🔥"
              active={filter === 'urgent'}
              color={palette.coral}
              onPress={() => setFilter('urgent')}
            />
            <ChipPill
              label={`Done (${doneCount})`}
              emoji="✅"
              active={filter === 'done'}
              color={palette.mint}
              onPress={() => setFilter('done')}
            />
          </View>
        </View>
      </ClayCard>

      {/* QUEST TICKET STACK */}
      {filteredTodos.length === 0 ? (
        <ClayCard style={{ padding: 30, alignItems: 'center', gap: 8 }}>
          <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 22, fontWeight: '700', color: palette.ink }}>
            {filter === 'done' ? 'No stamped quests yet!' : 'Desk is spotless! ✨'}
          </Text>
          <Text style={{ fontSize: 14, fontWeight: '700', color: palette.inkMuted }}>
            {filter === 'done'
              ? 'Check off your first quest above to hear that crisp stamp.'
              : 'Drop a quick quest above or take a victory breather.'}
          </Text>
        </ClayCard>
      ) : (
        <View style={{ gap: 12 }}>
          {filteredTodos.map((todo) => {
            const meta = priorityMeta(todo.priority);
            const isDone = todo.completed === 1;
            return (
              <ClayCard
                key={todo.id}
                accentColor={isDone ? palette.mint : meta.color}
                style={{
                  padding: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  opacity: isDone ? 0.78 : 1,
                }}
              >
                <Pressable
                  onPress={async () => {
                    const becomingDone = await data.flipTodo(todo);
                    if (becomingDone) {
                      triggerBurst({
                        title: 'Quest Stamped!',
                        subtitle: todo.title,
                        xp: 20,
                        color: meta.color,
                      });
                    } else {
                      playSound('tap');
                    }
                  }}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    backgroundColor: isDone ? palette.mint : `${meta.color}1C`,
                    borderWidth: 2.5,
                    borderColor: isDone ? palette.mint : meta.color,
                    borderBottomWidth: 4,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MaterialIcons
                    name="check"
                    size={22}
                    color={isDone ? '#FFFFFF' : `${meta.color}66`}
                  />
                </Pressable>

                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontSize: 18,
                      fontWeight: '700',
                      color: palette.ink,
                      textDecorationLine: isDone ? 'line-through' : 'none',
                    }}
                  >
                    {todo.title}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <View
                      style={{
                        backgroundColor: `${meta.color}22`,
                        paddingHorizontal: 9,
                        paddingVertical: 2,
                        borderRadius: 999,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '900', color: meta.color }}>
                        {meta.label}
                      </Text>
                    </View>
                    {todo.due_date ? (
                      <Text style={{ fontSize: 12, fontWeight: '700', color: palette.inkMuted }}>
                        Due {todo.due_date}
                      </Text>
                    ) : null}
                  </View>
                </View>

                {!isDone ? (
                  <ClayButton
                    label="Orbit"
                    icon="rocket-launch"
                    size="sm"
                    color={palette.violet}
                    shadowColor={palette.violetDark}
                    onPress={() => onFocusTodo(todo)}
                  />
                ) : null}

                <Pressable
                  onPress={async () => {
                    playSound('tap');
                    await data.deleteTodoById(todo.id);
                  }}
                  style={{ padding: 8, opacity: 0.55 }}
                >
                  <MaterialIcons name="delete-outline" size={20} color={palette.inkMuted} />
                </Pressable>
              </ClayCard>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}
