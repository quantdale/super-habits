import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { PillChip } from '@/core/ui/PillChip';
import { useUnsavedDraft } from '@/core/ui/unsavedDrafts';
import { SECTION_COLORS } from '@/constants/sectionColors';
import { CaptureTypePicker } from './CaptureTypePicker';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { addTodo, removeTodo } from '@/features/todos/todos.data';
import { addHabit, deleteHabit } from '@/features/habits/habits.data';
import { deleteCalorieEntry } from '@/features/calories/calories.data';
import { submitQuickCaptureCalorie } from '@/features/quick-capture/quickCaptureCalorie.submit';
import { parseQuickCapture } from '@/features/quick-capture/quickCapture.domain';
import { sanitizeNumericInput, parseNumericInput } from '@/lib/numericInput';
import { createSubmitGuard } from '@/lib/submitGuard';
import {
  loadLastCaptureMode,
  nextCalorieCaptureKey,
  persistLastCaptureMode,
  pruneExpiredRecentCaptures,
  pushRecentCapture,
  removeRecentCapture,
  undoRecentCapture,
  type RecentCapture,
} from '@/features/quick-capture/recentCaptures';
import type { TodoPriority } from '@/core/db/types';

type CaptureMode = 'todo' | 'habit' | 'calorie' | 'focus';

const MODES: { key: CaptureMode; label: string }[] = [
  { key: 'todo', label: 'Task' },
  { key: 'habit', label: 'Habit' },
  { key: 'calorie', label: 'Meal' },
  { key: 'focus', label: 'Focus' },
];

const PRIORITIES: TodoPriority[] = ['urgent', 'normal', 'low'];
const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;

export function QuickCaptureOverlay() {
  const { tokens, sectionAccents } = useAppTheme();
  const { closeQuickCapture, setActiveSection } = useAppNavigation();
  const [mode, setMode] = useState<CaptureMode>('todo');

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TodoPriority>('normal');
  const [priorityTouched, setPriorityTouched] = useState(false);
  const [mealType, setMealType] = useState<(typeof MEAL_TYPES)[number]>('breakfast');
  const [calories, setCalories] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [recent, setRecent] = useState<RecentCapture[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const submitGuard = useRef(createSubmitGuard());

  // RA-PLAN-04: register active typed draft fields with the app-wide unsaved
  // draft signal so reload/update prompts never silently drop typed input.
  const hasDraft = !submitting && (title.trim().length > 0 || calories.trim().length > 0);
  useUnsavedDraft(hasDraft, `${mode}:${title}:${calories}`);

  // Restore last-used destination mode (clamped to the 4 valid modes).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const storedMode = await loadLastCaptureMode();
      if (cancelled) return;
      if (storedMode && MODES.some((m) => m.key === storedMode)) {
        setMode(storedMode as CaptureMode);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Periodically prune expired session Undo entries after 60 seconds (RA-PLAN-06).
  useEffect(() => {
    if (recent.length === 0) return;
    const timer = setInterval(() => {
      setRecent((prev) => pruneExpiredRecentCaptures(prev));
    }, 5_000);
    return () => clearInterval(timer);
  }, [recent.length]);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(timer);
  }, [saved]);

  const parsed = useMemo(() => {
    if (mode !== 'todo') return null;
    return parseQuickCapture(title);
  }, [mode, title]);

  const resetForm = useCallback(() => {
    setTitle('');
    setCalories('');
    setPriority('normal');
    setPriorityTouched(false);
    setError(null);
  }, []);

  const switchMode = useCallback(
    (next: CaptureMode) => {
      if (next === mode) return;
      setMode(next);
      persistLastCaptureMode(next);
      resetForm();
      setError(null);
      setSaved(false);
    },
    [mode, resetForm],
  );

  const pushRecent = useCallback((entry: RecentCapture) => {
    setRecent((prev) => pushRecentCapture(prev, entry));
  }, []);

  const handleUndo = useCallback(
    async (key: string) => {
      try {
        const { removed, expired } = await undoRecentCapture(recent, key);
        if (removed) {
          setRecent((prev) => removeRecentCapture(prev, key));
        }
        if (expired) {
          setError('Undo expired after 60 seconds.');
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Undo failed.');
      }
    },
    [recent],
  );

  const handleSubmit = useCallback(async () => {
    if (!submitGuard.current.tryStart()) return;
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'todo') {
        if (!parsed || !parsed.title) {
          setError('Task title is required.');
          return;
        }
        const id = await addTodo({
          title: parsed.title,
          priority: priorityTouched ? priority : parsed.priority,
          dueDate: parsed.dueDateKey,
        });
        pushRecent({
          key: `todo:${id}`,
          label: `Task · ${parsed.title}`,
          createdAtMs: Date.now(),
          undo: () => removeTodo(id),
        });
      } else if (mode === 'habit') {
        if (!title.trim()) {
          setError('Habit name is required.');
          return;
        }
        const id = await addHabit(title.trim(), 1, 'anytime');
        pushRecent({
          key: `habit:${id}`,
          label: `Habit · ${title.trim()}`,
          createdAtMs: Date.now(),
          undo: () => deleteHabit(id),
        });
      } else if (mode === 'calorie') {
        const cal = parseNumericInput(calories);
        if (!title.trim() || cal === null || cal <= 0) {
          setError('Food name and a positive calorie amount are required.');
          return;
        }
        const capturedFood = title.trim();
        const entryId = await submitQuickCaptureCalorie({
          foodName: capturedFood,
          calories: cal,
          mealType,
        });
        pushRecent({
          key: nextCalorieCaptureKey(entryId),
          label: `${capturedFood} · ${cal} kcal`,
          createdAtMs: Date.now(),
          calorieEntryId: entryId,
          undo: () => deleteCalorieEntry(entryId),
        });
      } else if (mode === 'focus') {
        setActiveSection('pomodoro');
        closeQuickCapture();
        return;
      }
      resetForm();
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not capture.');
    } finally {
      submitGuard.current.finish();
      setSubmitting(false);
    }
  }, [
    mode,
    parsed,
    priorityTouched,
    priority,
    title,
    calories,
    mealType,
    setActiveSection,
    closeQuickCapture,
    resetForm,
    pushRecent,
  ]);

  return (
    <View className="gap-3">
      <Text variant="titleMd" style={{ color: tokens.text }}>
        Add something
      </Text>

      {mode !== 'focus' ? (
        <CaptureInput
          label={mode === 'calorie' ? 'Food name' : mode === 'habit' ? 'Habit name' : 'Title'}
          value={title}
          onChangeText={(t) => {
            setSaved(false);
            setTitle(t);
          }}
          placeholder="What do you want to remember?"
          autoFocus
          onSubmitEditing={handleSubmit}
        />
      ) : null}

      <CaptureTypePicker modes={MODES} selected={mode} onSelect={switchMode} />

      {mode === 'focus' ? (
        <View className="items-center gap-3 py-4">
          <Text variant="bodyMd" tone="muted">
            Jump straight into a focus session.
          </Text>
          <Button label="Start Focus" onPress={handleSubmit} color={SECTION_COLORS.focus} />
        </View>
      ) : (
        <>
          {parsed && (parsed.dueDateKey || parsed.priority !== 'normal') ? (
            <View className="flex-row flex-wrap gap-2">
              {parsed.dueDateKey ? (
                <View
                  className="rounded-full border px-3 py-1"
                  style={{ borderColor: tokens.border }}
                >
                  <Text variant="caption" style={{ color: tokens.textMuted }}>
                    Due {parsed.dueDateKey}
                  </Text>
                </View>
              ) : null}
              {parsed.priority !== 'normal' && !priorityTouched ? (
                <View
                  className="rounded-full border px-3 py-1"
                  style={{ borderColor: tokens.border }}
                >
                  <Text variant="caption" style={{ color: tokens.textMuted }}>
                    {parsed.priority}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {mode === 'todo' ? (
            <View className="flex-row flex-wrap">
              {PRIORITIES.map((p) => (
                <PillChip
                  key={p}
                  label={p}
                  active={priorityTouched ? priority === p : p === (parsed?.priority ?? 'normal')}
                  color={tokens.iconMuted}
                  onPress={() => {
                    setPriority(p);
                    setPriorityTouched(true);
                  }}
                />
              ))}
            </View>
          ) : null}

          {mode === 'calorie' ? (
            <>
              <CaptureInput
                label="Calories"
                value={calories}
                onChangeText={(text) => setCalories(sanitizeNumericInput(text))}
                keyboardType="numeric"
                placeholder="0"
                onSubmitEditing={handleSubmit}
              />
              <View className="flex-row flex-wrap">
                {MEAL_TYPES.map((mt) => (
                  <PillChip
                    key={mt}
                    label={mt}
                    active={mealType === mt}
                    color={SECTION_COLORS.calories}
                    onPress={() => setMealType(mt)}
                  />
                ))}
              </View>
            </>
          ) : null}

          {error ? (
            <Text variant="caption" style={{ color: tokens.dangerSolid }}>
              {error}
            </Text>
          ) : null}
          {saved ? (
            <Text variant="caption" style={{ color: sectionAccents.habits.text }}>
              Captured.
            </Text>
          ) : null}

          <Button
            label={submitting ? 'Capturing…' : 'Capture'}
            onPress={handleSubmit}
            size="lg"
            fullWidth
          />

          {recent.length > 0 ? (
            <View className="gap-2">
              <Text variant="label" tone="muted">
                Recent captures
              </Text>
              {recent.map((r) => (
                <View
                  key={r.key}
                  className="flex-row items-center justify-between gap-3 rounded-xl border px-3 py-2"
                  style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
                >
                  <Text
                    variant="caption"
                    className="flex-1"
                    style={{ color: tokens.text }}
                    numberOfLines={1}
                  >
                    {r.label}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Undo ${r.label}`}
                    onPress={() => void handleUndo(r.key)}
                    hitSlop={8}
                  >
                    <Text variant="label" style={{ color: tokens.dangerSolid }}>
                      Undo
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

/** Local text field with Enter-to-submit (core/ui TextField has no submit hook). */
function CaptureInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  onSubmitEditing,
  autoFocus = false,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric';
  onSubmitEditing: () => void;
  autoFocus?: boolean;
}) {
  const { tokens } = useAppTheme();
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!autoFocus) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 150);
    return () => clearTimeout(timer);
  }, [autoFocus]);

  return (
    <View className="mb-1">
      <Text variant="label" tone="muted" className="mb-1.5">
        {label}
      </Text>
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        className="rounded-2xl border px-4 py-3 text-base"
        style={{
          minHeight: 48,
          borderColor: tokens.border,
          backgroundColor: tokens.surfaceElevated,
          color: tokens.text,
        }}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={tokens.textMuted}
        keyboardType={keyboardType}
        returnKeyType="done"
        submitBehavior="submit"
        blurOnSubmit={false}
        onSubmitEditing={onSubmitEditing}
      />
    </View>
  );
}
