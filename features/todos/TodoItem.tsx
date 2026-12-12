import { Text } from '@/core/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';
import { Platform, Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Swipeable } from 'react-native-gesture-handler';
import { MenuSheet } from '@/core/ui/MenuSheet';
import { SwipeRightActions } from '@/core/ui/SwipeRightActions';
import { useCheckBurst } from '@/core/ui/motion/useCheckBurst';
import { useSpaceActivation } from '@/core/ui/useSpaceActivation';
import { useAppTheme } from '@/core/providers/themeContext';
import { useMotionDuration, useReducedMotion } from '@/core/theme/motion';
import { radius, size } from '@/core/theme/designTokens';
import { MODULE_TILES, SECTION_COLORS } from '@/constants/sectionColors';
import { toDateKey } from '@/lib/time';
import { buildTodoRowMeta, type TodoRowMetaTone } from './todos.domain';
import type { Todo, TodoPriority } from './types';
import { USE_NATIVE_DRIVER } from '@/core/ui/nativeDriver';

type Props = {
  todo: Todo;
  /** Long-press starts drag-reorder when manual order is active. */
  onLongPress: () => void;
  isActive: boolean;
  onToggle: () => void;
  onDelete: () => void;
  /** Row disclosure: tapping the row opens the task editor. */
  onEdit: () => void;
  /** Resolved project name for the metadata line (omitted when unknown). */
  projectName?: string | null;
};

const PRIORITY_DOT_COLOR: Record<TodoPriority, string> = {
  urgent: MODULE_TILES.workout.tile,
  normal: MODULE_TILES.todos.tile,
  low: MODULE_TILES.focus.tile,
};

/**
 * Trailing "more" control giving every row a non-gesture route to Edit/Delete
 * (Design DNA §15: swipe/drag always has an equivalent visible control).
 */
function RowMoreButton({ title, onPress }: { title: string; onPress: () => void }) {
  const { tokens } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`More actions for ${title}`}
      hitSlop={6}
      className="h-11 w-11 items-center justify-center rounded-full"
    >
      <MaterialIcons name="more-horiz" size={20} color={tokens.iconMuted} />
    </Pressable>
  );
}

/**
 * Momentum Mosaic circular completion checkbox:
 * 28px circular face inside a 48pt touch target (`size.touchTargetMin`).
 * Done = fresh lime fill (`MODULE_TILES.habits.tile`) with crisp dark check ink
 * (`MODULE_TILES.habits.ink`); unchecked = clean circular border.
 *
 * Uses unified Reanimated v4 spring scale + `useCheckBurst` dot burst,
 * honoring `useReducedMotion()`.
 */
function TodoCheckControl({
  title,
  done,
  onPress,
}: {
  title: string;
  done: boolean;
  onPress: () => void;
}) {
  const { tokens } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const burst = useCheckBurst();
  const pressScale = useSharedValue(1);
  const circleSize = 26;
  const targetSize = size.touchTargetMin;

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const settle = (toValue: number) => {
    if (reducedMotion) {
      pressScale.value = toValue;
      return;
    }
    pressScale.value = withSpring(toValue, {
      damping: 18,
      stiffness: 320,
    });
  };

  const handlePress = () => {
    burst.trigger();
    onPress();
  };
  const checkboxRef = useSpaceActivation({
    role: 'checkbox',
    onActivate: handlePress,
    includeEnter: true,
  });

  return (
    <Pressable
      ref={checkboxRef}
      onPress={handlePress}
      onPressIn={() => settle(0.88)}
      onPressOut={() => settle(1)}
      hitSlop={6}
      accessibilityRole="checkbox"
      accessibilityLabel={`${done ? 'Mark incomplete' : 'Mark complete'}: ${title}`}
      accessibilityState={{ checked: done }}
      aria-checked={done}
      style={{
        width: targetSize,
        height: targetSize,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View style={{ width: circleSize, height: circleSize }}>
        {burst.burstCount > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              burst.burstStyle,
              {
                position: 'absolute',
                top: 0,
                left: 0,
                width: circleSize,
                height: circleSize,
              },
            ]}
          >
            {Array.from({ length: burst.burstCount }, (_, index) => {
              const angle = (index / burst.burstCount) * Math.PI * 2;
              return (
                <View
                  key={index}
                  style={{
                    position: 'absolute',
                    top: circleSize / 2 - 2.5 + Math.sin(angle) * 20,
                    left: circleSize / 2 - 2.5 + Math.cos(angle) * 20,
                    width: 5,
                    height: 5,
                    borderRadius: radius.full,
                    backgroundColor: MODULE_TILES.habits.tile,
                  }}
                />
              );
            })}
          </Animated.View>
        ) : null}
        <Animated.View
          style={[
            scaleStyle,
            {
              width: circleSize,
              height: circleSize,
              borderRadius: circleSize / 2,
              borderWidth: done ? 1.5 : 1.75,
              borderColor: done ? MODULE_TILES.habits.onTileFill : tokens.borderStrong,
              backgroundColor: done ? MODULE_TILES.habits.tile : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            },
          ]}
        >
          {done ? <MaterialIcons name="check" size={16} color={MODULE_TILES.habits.ink} /> : null}
        </Animated.View>
      </View>
    </Pressable>
  );
}

function metaToneColor(tone: TodoRowMetaTone, tokens: ReturnType<typeof useAppTheme>['tokens']) {
  if (tone === 'danger') return tokens.dangerText;
  if (tone === 'warning') return tokens.warningText;
  return tokens.textMuted;
}

/**
 * Compact Momentum Mosaic task row: circular lime completion checkbox + title +
 * quiet single-line metadata with colored priority indicator + overflow trigger.
 * Keeps W6.5 expanding-row geometry and full 48pt touch targets.
 */
export const TodoItem = memo(function TodoItem({
  todo,
  onLongPress,
  isActive,
  onToggle,
  onDelete,
  onEdit,
  projectName = null,
}: Props) {
  const { tokens } = useAppTheme();
  const done = todo.completed === 1;
  const [menuVisible, setMenuVisible] = useState(false);
  const reducedMotion = useReducedMotion();
  const settleDuration = useMotionDuration('feedback');
  const prevDoneRef = useRef(done);
  const settleOpacity = useSharedValue(1);
  const swipeableRef = useRef<Swipeable>(null);
  const [actionsVisible, setActionsVisible] = useState(false);
  const todayKey = toDateKey();
  const metaItems = buildTodoRowMeta(todo, todayKey, { projectName });

  const settleStyle = useAnimatedStyle(() => ({
    opacity: settleOpacity.value,
  }));

  useEffect(() => {
    const wasDone = prevDoneRef.current;
    prevDoneRef.current = done;
    if (wasDone || !done || reducedMotion) {
      return;
    }
    settleOpacity.value = 0.45;
    settleOpacity.value = withTiming(1, { duration: settleDuration });
  }, [done, reducedMotion, settleDuration, settleOpacity]);

  const openMenu = useCallback(() => setMenuVisible(true), []);
  const closeMenu = useCallback(() => setMenuVisible(false), []);
  const handleEdit = useCallback(() => {
    swipeableRef.current?.close();
    onEdit();
  }, [onEdit]);
  const handleDelete = useCallback(() => {
    swipeableRef.current?.close();
    onDelete();
  }, [onDelete]);

  const titleColor = done ? tokens.textMuted : tokens.text;
  const titleWeight = done ? '600' : '700';

  let metaLine: ReactNode = null;
  if (metaItems.length > 0) {
    metaLine = (
      <View className="mt-0.5 flex-row items-center" style={{ gap: 6 }}>
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: radius.full,
            backgroundColor: PRIORITY_DOT_COLOR[todo.priority],
          }}
        />
        <Text variant="caption" numberOfLines={1} style={{ flexShrink: 1 }}>
          {metaItems.map((item, index) => (
            <Text
              key={item.key}
              variant="caption"
              style={{ color: metaToneColor(item.tone, tokens) }}
            >
              {index > 0 ? ' · ' : ''}
              {item.text}
            </Text>
          ))}
        </Text>
      </View>
    );
  }

  return (
    <>
      <Animated.View style={settleStyle}>
        <Swipeable
          ref={swipeableRef}
          useNativeAnimations={USE_NATIVE_DRIVER}
          onSwipeableWillOpen={Platform.OS === 'web' ? () => setActionsVisible(true) : undefined}
          onSwipeableWillClose={Platform.OS === 'web' ? () => setActionsVisible(false) : undefined}
          renderRightActions={() => (
            <SwipeRightActions
              editColor={SECTION_COLORS.todos}
              visible={actionsVisible}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          )}
          rightThreshold={40}
          overshootRight={false}
        >
          <Pressable
            onPress={onEdit}
            onLongPress={onLongPress}
            delayLongPress={180}
            accessibilityRole="button"
            accessibilityLabel={`Edit task: ${todo.title}`}
            accessibilityHint="Opens task details"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingVertical: 3,
              paddingLeft: 2,
              paddingRight: 2,
              backgroundColor: isActive ? tokens.surfaceElevated : 'transparent',
              opacity: isActive ? 0.88 : 1,
              borderBottomWidth: 1,
              borderBottomColor: tokens.border,
            }}
          >
            <TodoCheckControl title={todo.title} done={done} onPress={onToggle} />
            <View className="min-w-0 flex-1">
              <Text
                variant="bodyMd"
                className={done ? 'line-through' : ''}
                style={{ color: titleColor, fontWeight: titleWeight }}
              >
                {todo.title}
              </Text>
              {metaLine}
            </View>
            <RowMoreButton title={todo.title} onPress={openMenu} />
          </Pressable>
        </Swipeable>
      </Animated.View>
      <MenuSheet
        visible={menuVisible}
        onClose={closeMenu}
        title={todo.title}
        items={[
          { icon: 'edit', label: 'Edit', onPress: onEdit },
          { icon: 'delete', label: 'Delete', destructive: true, onPress: onDelete },
        ]}
      />
    </>
  );
}, areTodoItemPropsEqual);

function areTodoItemPropsEqual(previous: Props, next: Props): boolean {
  return (
    previous.todo.id === next.todo.id &&
    previous.todo.updated_at === next.todo.updated_at &&
    previous.todo.completed === next.todo.completed &&
    previous.todo.sort_order === next.todo.sort_order &&
    previous.todo.due_date === next.todo.due_date &&
    previous.todo.deleted_at === next.todo.deleted_at &&
    previous.todo.priority === next.todo.priority &&
    previous.projectName === next.projectName &&
    previous.isActive === next.isActive
  );
}
