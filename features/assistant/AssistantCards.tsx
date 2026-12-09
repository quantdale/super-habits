import React, { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import type { AppSection } from '@/core/providers/navigationContext';
import { Button } from '@/core/ui/Button';
import { NumberStepperField } from '@/core/ui/NumberStepperField';
import { Text } from '@/core/ui/Text';
import { dateKeyToLocalDate, toDateKey } from '@/lib/time';
import {
  recomputeNutritionTotals,
  resolveNutritionStepperBounds,
  type ActionPreviewCard,
  type AssistantCard,
  type BatchConfirmationCard,
  type ChoiceCard,
  type ClarificationCard,
  type DataSummaryCard,
  type DateTimeCard,
  type NumericStepperCard,
  type NutritionPerUnitEstimate,
  type ProposedActionItem,
  type SuccessUndoCard,
  type UndoDescriptor,
} from './cardSchemas';

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const date = dateKeyToLocalDate(dateKey);
  date.setDate(date.getDate() + deltaDays);
  return toDateKey(date);
}

export type AssistantCardCallbacks = {
  onSendQuickReply: (text: string) => void;
  onConfirmActionPreview: (
    card: ActionPreviewCard,
    updatedAction: ProposedActionItem,
    isRetry?: boolean,
  ) => Promise<void>;
  onCancelActionPreview: (card: ActionPreviewCard) => void;
  onConfirmBatch: (card: BatchConfirmationCard, isRetry?: boolean) => Promise<void>;
  onCancelBatch: (card: BatchConfirmationCard) => void;
  onConfirmNutritionStepper: (
    card: NumericStepperCard,
    quantity: number,
    unit: string,
    perUnit?: NutritionPerUnitEstimate,
  ) => Promise<void>;
  onUndo: (card: SuccessUndoCard, undo: UndoDescriptor) => Promise<void>;
  onNavigateSection: (section: AppSection) => void;
};

function ChoiceCardView({
  card,
  onSendQuickReply,
}: {
  card: ChoiceCard;
  onSendQuickReply: (text: string) => void;
}) {
  const { tokens } = useAppTheme();
  const [selected, setSelected] = useState<string[]>(card.selectedValues ?? []);

  const toggle = (value: string) => {
    if (!card.multiSelect) {
      setSelected([value]);
      onSendQuickReply(value);
      return;
    }
    setSelected((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
    );
  };

  return (
    <View
      className="mt-2 rounded-2xl border p-3"
      style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
    >
      <Text variant="bodyMd" className="font-bold" style={{ color: tokens.text }}>
        {card.title}
      </Text>
      {card.subtitle ? (
        <Text variant="caption" tone="muted" className="mt-0.5">
          {card.subtitle}
        </Text>
      ) : null}
      <View className="mt-2 flex-row flex-wrap gap-2">
        {card.options.map((opt) => {
          const isPicked = selected.includes(opt.value);
          return (
            <Pressable
              key={opt.id}
              onPress={() => toggle(opt.value)}
              accessibilityRole="button"
              accessibilityLabel={opt.label}
              className="rounded-full border px-3 py-2"
              style={{
                minHeight: 44,
                minWidth: 44,
                justifyContent: 'center',
                borderColor: isPicked ? tokens.primary : tokens.border,
                backgroundColor: isPicked ? tokens.chipBackground : tokens.surfaceElevated,
              }}
            >
              <Text
                variant="caption"
                className="font-semibold"
                style={{ color: isPicked ? tokens.primary : tokens.text }}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {card.multiSelect && selected.length > 0 ? (
        <View className="mt-2">
          <Button
            label={`Apply selected (${selected.length})`}
            onPress={() => onSendQuickReply(selected.join(', '))}
          />
        </View>
      ) : null}
    </View>
  );
}

function NumericStepperCardView({
  card,
  onConfirmNutritionStepper,
  onSendQuickReply,
}: {
  card: NumericStepperCard;
  onConfirmNutritionStepper: (
    card: NumericStepperCard,
    quantity: number,
    unit: string,
    perUnit?: NutritionPerUnitEstimate,
  ) => Promise<void>;
  onSendQuickReply: (text: string) => void;
}) {
  const { tokens } = useAppTheme();
  const [qtyText, setQtyText] = useState(String(card.value));
  const [unit, setUnit] = useState(card.unit);
  const [perUnit, setPerUnit] = useState(card.nutritionEstimate?.perUnit ?? null);
  const [submitting, setSubmitting] = useState(false);

  const parsedQty = Number.parseFloat(qtyText.replace(',', '.'));
  const safeQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : card.value;
  const totals = perUnit ? recomputeNutritionTotals(perUnit, safeQty) : null;
  const activeBounds =
    unit === card.unit
      ? { min: card.min, max: card.max, step: card.step }
      : resolveNutritionStepperBounds(unit, safeQty);

  return (
    <View
      className="mt-2 rounded-2xl border p-3"
      style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
    >
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="bodyMd" className="font-bold" style={{ color: tokens.text }}>
          {card.title}
        </Text>
        {card.nutritionEstimate ? (
          <View
            className="rounded-full px-2 py-0.5"
            style={{ backgroundColor: tokens.warningBackground }}
          >
            <Text variant="caption" className="font-bold" style={{ color: tokens.warningText }}>
              Estimate
            </Text>
          </View>
        ) : null}
      </View>
      {card.subtitle ? (
        <Text variant="caption" tone="muted" className="mt-0.5">
          {card.subtitle}
        </Text>
      ) : null}

      {card.unitOptions && card.unitOptions.length > 0 ? (
        <View className="mt-2 flex-row flex-wrap gap-1.5">
          {card.unitOptions.map((opt) => {
            const active = opt.unit === unit;
            return (
              <Pressable
                key={opt.label}
                onPress={() => {
                  setUnit(opt.unit);
                  if (opt.perUnit) setPerUnit(opt.perUnit);
                }}
                accessibilityRole="button"
                className="justify-center rounded-full border px-3 py-2"
                style={{
                  minHeight: 44,
                  minWidth: 44,
                  borderColor: active ? tokens.primary : tokens.border,
                  backgroundColor: active ? tokens.chipBackground : tokens.surfaceElevated,
                }}
              >
                <Text
                  variant="caption"
                  className="font-semibold"
                  style={{ color: active ? tokens.primary : tokens.text }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View className="mt-3">
        <NumberStepperField
          label={`Quantity (${unit})`}
          value={qtyText}
          onChange={setQtyText}
          min={activeBounds.min}
          max={activeBounds.max}
          step={activeBounds.step}
          unit={unit}
          allowDecimal
        />
      </View>

      {totals ? (
        <View
          className="mt-2 rounded-xl px-3 py-2"
          style={{ backgroundColor: tokens.surfaceElevated }}
        >
          <Text variant="bodyMd" className="font-bold" style={{ color: tokens.text }}>
            {totals.calories} kcal
          </Text>
          <Text variant="caption" tone="muted">
            Protein {totals.protein}g · Carbs {totals.carbs}g · Fat {totals.fats}g
          </Text>
        </View>
      ) : null}

      <View className="mt-3 flex-row gap-2">
        {card.confirmed ? (
          <Text variant="caption" className="font-semibold" style={{ color: tokens.accent }}>
            Logged
          </Text>
        ) : card.nutritionEstimate ? (
          <Button
            label={submitting ? 'Logging...' : 'Confirm & log'}
            disabled={submitting}
            onPress={() => {
              setSubmitting(true);
              void onConfirmNutritionStepper(card, safeQty, unit, perUnit ?? undefined).finally(
                () => setSubmitting(false),
              );
            }}
          />
        ) : (
          <Button
            label={`Use ${safeQty} ${unit}`}
            onPress={() => onSendQuickReply(`${safeQty} ${unit}`)}
          />
        )}
      </View>
    </View>
  );
}

function DateTimeCardView({
  card,
  onSendQuickReply,
}: {
  card: DateTimeCard;
  onSendQuickReply: (text: string) => void;
}) {
  const { tokens } = useAppTheme();
  const [dateKey, setDateKey] = useState(card.dateKey);
  const [timeValue, setTimeValue] = useState(card.timeValue ?? '09:00');
  const today = toDateKey();
  const tomorrow = addDaysToDateKey(today, 1);
  const nextWeek = addDaysToDateKey(today, 7);

  return (
    <View
      className="mt-2 rounded-2xl border p-3"
      style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
    >
      <Text variant="bodyMd" className="font-bold" style={{ color: tokens.text }}>
        {card.title}
      </Text>
      <View className="mt-2 flex-row flex-wrap gap-2">
        {[
          { label: 'Today', value: today },
          { label: 'Tomorrow', value: tomorrow },
          { label: 'Next week', value: nextWeek },
        ].map((preset) => (
          <Pressable
            key={preset.label}
            onPress={() => setDateKey(preset.value)}
            accessibilityRole="button"
            className="justify-center rounded-full border px-3 py-2"
            style={{
              minHeight: 44,
              minWidth: 44,
              borderColor: dateKey === preset.value ? tokens.primary : tokens.border,
              backgroundColor:
                dateKey === preset.value ? tokens.chipBackground : tokens.surfaceElevated,
            }}
          >
            <Text variant="caption" className="font-semibold" style={{ color: tokens.text }}>
              {preset.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View className="mt-2 flex-row gap-2">
        <TextInput
          value={dateKey}
          onChangeText={setDateKey}
          accessibilityLabel="Date (YYYY-MM-DD)"
          placeholder="YYYY-MM-DD"
          placeholderTextColor={tokens.textSubtle}
          className="flex-1 rounded-xl border px-3 py-2 text-sm"
          style={{
            minHeight: 44,
            minWidth: 0,
            borderColor: tokens.border,
            color: tokens.text,
            backgroundColor: tokens.surfaceElevated,
          }}
        />
        {card.includeTime ? (
          <TextInput
            value={timeValue}
            onChangeText={setTimeValue}
            accessibilityLabel="Time (HH:MM)"
            placeholder="09:00"
            placeholderTextColor={tokens.textSubtle}
            className="w-24 rounded-xl border px-3 py-2 text-sm"
            style={{
              minHeight: 44,
              minWidth: 0,
              borderColor: tokens.border,
              color: tokens.text,
              backgroundColor: tokens.surfaceElevated,
            }}
          />
        ) : null}
      </View>
      <View className="mt-2">
        <Button
          label="Confirm date"
          onPress={() =>
            onSendQuickReply(card.includeTime ? `${dateKey} at ${timeValue}` : dateKey)
          }
        />
      </View>
    </View>
  );
}

function ActionPreviewCardView({
  card,
  onConfirmActionPreview,
  onCancelActionPreview,
}: {
  card: ActionPreviewCard;
  onConfirmActionPreview: (
    card: ActionPreviewCard,
    updatedAction: ProposedActionItem,
    isRetry?: boolean,
  ) => Promise<void>;
  onCancelActionPreview: (card: ActionPreviewCard) => void;
}) {
  const { tokens } = useAppTheme();
  const editableTitleKey =
    typeof card.action.payload.title === 'string'
      ? 'title'
      : typeof card.action.payload.name === 'string'
        ? 'name'
        : null;
  const [editedName, setEditedName] = useState(
    editableTitleKey && typeof card.action.payload[editableTitleKey] === 'string'
      ? card.action.payload[editableTitleKey]
      : '',
  );
  const [busy, setBusy] = useState(false);

  const isPending = card.state === 'pending';
  const isFailed = card.state === 'failed';

  return (
    <View
      className="mt-2 rounded-2xl border p-3"
      style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
    >
      <Text variant="bodyMd" className="font-bold" style={{ color: tokens.text }}>
        {card.title}
      </Text>
      {card.subtitle ? (
        <Text variant="caption" tone="muted" className="mt-0.5">
          {card.subtitle}
        </Text>
      ) : null}
      <Text variant="bodyMd" className="mt-2" style={{ color: tokens.text }}>
        {card.action.summary}
      </Text>

      {editableTitleKey && isPending ? (
        <TextInput
          value={editedName}
          onChangeText={setEditedName}
          accessibilityLabel="Edit preview title"
          className="mt-2 rounded-xl border px-3 py-2 text-sm"
          style={{
            minHeight: 44,
            minWidth: 0,
            borderColor: tokens.border,
            color: tokens.text,
            backgroundColor: tokens.surfaceElevated,
          }}
        />
      ) : null}

      {card.statusMessage ? (
        <Text variant="caption" className="mt-2 font-semibold" style={{ color: tokens.textMuted }}>
          {card.statusMessage}
        </Text>
      ) : null}

      {isPending ? (
        <View className="mt-3 flex-row gap-2">
          <Button
            label={busy ? 'Applying...' : 'Confirm'}
            disabled={busy}
            onPress={() => {
              setBusy(true);
              const nextAction: ProposedActionItem = editableTitleKey
                ? {
                    ...card.action,
                    payload: { ...card.action.payload, [editableTitleKey]: editedName },
                  }
                : card.action;
              void onConfirmActionPreview(card, nextAction, false).finally(() => setBusy(false));
            }}
          />
          <Button
            label="Cancel"
            variant="ghost"
            disabled={busy}
            onPress={() => onCancelActionPreview(card)}
          />
        </View>
      ) : null}

      {isFailed ? (
        <View className="mt-3 flex-row gap-2">
          <Button
            label={busy ? 'Retrying...' : 'Retry failed action'}
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void onConfirmActionPreview(card, card.action, true).finally(() => setBusy(false));
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

function BatchConfirmationCardView({
  card,
  onConfirmBatch,
  onCancelBatch,
}: {
  card: BatchConfirmationCard;
  onConfirmBatch: (card: BatchConfirmationCard, isRetry?: boolean) => Promise<void>;
  onCancelBatch: (card: BatchConfirmationCard) => void;
}) {
  const { tokens } = useAppTheme();
  const [busy, setBusy] = useState(false);

  return (
    <View
      className="mt-2 rounded-2xl border p-3"
      style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
    >
      <Text variant="bodyMd" className="font-bold" style={{ color: tokens.text }}>
        {card.title}
      </Text>
      {card.subtitle ? (
        <Text variant="caption" tone="muted" className="mt-0.5">
          {card.subtitle}
        </Text>
      ) : null}

      <View className="mt-2 gap-1.5">
        {card.items.map((item, idx) => (
          <View
            key={item.itemId}
            className="rounded-xl border px-3 py-2"
            style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
          >
            <Text variant="caption" className="font-semibold" style={{ color: tokens.text }}>
              {idx + 1}. {item.title}
              {item.status && item.status !== 'pending' ? ` (${item.status})` : ''}
            </Text>
            <Text variant="caption" tone="muted">
              {item.errorMessage ?? item.summary}
            </Text>
          </View>
        ))}
      </View>

      {card.statusMessage ? (
        <Text variant="caption" className="mt-2 font-semibold" style={{ color: tokens.textMuted }}>
          {card.statusMessage}
        </Text>
      ) : null}

      {card.state === 'pending' ? (
        <View className="mt-3 flex-row gap-2">
          <Button
            label={busy ? 'Applying...' : `Confirm all (${card.items.length})`}
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void onConfirmBatch(card, false).finally(() => setBusy(false));
            }}
          />
          <Button
            label="Cancel"
            variant="ghost"
            disabled={busy}
            onPress={() => onCancelBatch(card)}
          />
        </View>
      ) : null}

      {card.state === 'partial_failure' ? (
        <View className="mt-3 flex-row gap-2">
          <Button
            label={busy ? 'Retrying...' : 'Retry failed items'}
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void onConfirmBatch(card, true).finally(() => setBusy(false));
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

function SuccessUndoCardView({
  card,
  onUndo,
  onNavigateSection,
}: {
  card: SuccessUndoCard;
  onUndo: (card: SuccessUndoCard, undo: UndoDescriptor) => Promise<void>;
  onNavigateSection: (section: AppSection) => void;
}) {
  const { tokens } = useAppTheme();
  const [undoing, setUndoing] = useState(false);
  const undoingRef = useRef(false);

  return (
    <View
      className="mt-2 rounded-2xl border p-3"
      style={{ borderColor: tokens.accent, backgroundColor: tokens.surface }}
    >
      <Text variant="bodyMd" className="font-bold" style={{ color: tokens.text }}>
        {card.undone ? `${card.title} (undone)` : card.title}
      </Text>
      <Text variant="caption" tone="muted" className="mt-0.5">
        {card.summary}
      </Text>
      <View className="mt-2 flex-row flex-wrap gap-2">
        {card.undo && !card.undone ? (
          <Button
            label={undoing ? 'Undoing...' : 'Undo'}
            variant="ghost"
            disabled={undoing}
            onPress={() => {
              if (undoingRef.current || !card.undo) return;
              undoingRef.current = true;
              setUndoing(true);
              void onUndo(card, card.undo).finally(() => {
                undoingRef.current = false;
                setUndoing(false);
              });
            }}
          />
        ) : null}
        {card.section ? (
          <Button
            label={card.deepLinkLabel ?? 'View'}
            variant="ghost"
            onPress={() => onNavigateSection(card.section!)}
          />
        ) : null}
      </View>
    </View>
  );
}

function DataSummaryCardView({
  card,
  onNavigateSection,
}: {
  card: DataSummaryCard;
  onNavigateSection: (section: AppSection) => void;
}) {
  const { tokens } = useAppTheme();

  return (
    <View
      className="mt-2 rounded-2xl border p-3"
      style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
    >
      <Text variant="bodyMd" className="font-bold" style={{ color: tokens.text }}>
        {card.title}
      </Text>
      {card.subtitle ? (
        <Text variant="caption" tone="muted" className="mt-0.5">
          {card.subtitle}
        </Text>
      ) : null}
      <View className="mt-2 gap-2">
        {card.metrics.map((metric) => (
          <View key={metric.label}>
            <View className="flex-row items-center justify-between">
              <Text variant="caption" style={{ color: tokens.textMuted }}>
                {metric.label}
              </Text>
              <Text variant="caption" className="font-bold" style={{ color: tokens.text }}>
                {metric.valueText}
              </Text>
            </View>
            {typeof metric.ratio === 'number' ? (
              <View
                className="mt-1 h-2 overflow-hidden rounded-full"
                style={{ backgroundColor: tokens.surfaceSunken }}
              >
                <View
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(0, Math.min(100, Math.round(metric.ratio * 100)))}%`,
                    backgroundColor: tokens.primary,
                  }}
                />
              </View>
            ) : null}
          </View>
        ))}
      </View>
      {card.section ? (
        <View className="mt-2">
          <Button
            label="Open section"
            variant="ghost"
            onPress={() => onNavigateSection(card.section!)}
          />
        </View>
      ) : null}
    </View>
  );
}

function ClarificationCardView({
  card,
  onSendQuickReply,
}: {
  card: ClarificationCard;
  onSendQuickReply: (text: string) => void;
}) {
  const { tokens } = useAppTheme();
  return (
    <View
      className="mt-2 rounded-2xl border p-3"
      style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
    >
      <Text variant="bodyMd" className="font-semibold" style={{ color: tokens.text }}>
        {card.prompt}
      </Text>
      {card.quickReplies.length > 0 ? (
        <View className="mt-2 flex-row flex-wrap gap-2">
          {card.quickReplies.map((reply) => (
            <Pressable
              key={reply}
              onPress={() => onSendQuickReply(reply)}
              accessibilityRole="button"
              className="justify-center rounded-full border px-3 py-2"
              style={{
                minHeight: 44,
                minWidth: 44,
                borderColor: tokens.primary,
                backgroundColor: tokens.chipBackground,
              }}
            >
              <Text variant="caption" className="font-semibold" style={{ color: tokens.primary }}>
                {reply}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {card.allowFreeText ? (
        <Text variant="caption" tone="muted" className="mt-2">
          Or type your own answer below.
        </Text>
      ) : null}
    </View>
  );
}

export function AssistantCardList({
  cards,
  callbacks,
}: {
  cards: AssistantCard[];
  callbacks: AssistantCardCallbacks;
}) {
  if (cards.length === 0) return null;
  return (
    <View className="mt-1">
      {cards.map((card) => {
        switch (card.type) {
          case 'choice':
            return (
              <ChoiceCardView
                key={card.id}
                card={card}
                onSendQuickReply={callbacks.onSendQuickReply}
              />
            );
          case 'numeric_stepper':
            return (
              <NumericStepperCardView
                key={card.id}
                card={card}
                onConfirmNutritionStepper={callbacks.onConfirmNutritionStepper}
                onSendQuickReply={callbacks.onSendQuickReply}
              />
            );
          case 'date_time':
            return (
              <DateTimeCardView
                key={card.id}
                card={card}
                onSendQuickReply={callbacks.onSendQuickReply}
              />
            );
          case 'action_preview':
            return (
              <ActionPreviewCardView
                key={card.id}
                card={card}
                onConfirmActionPreview={callbacks.onConfirmActionPreview}
                onCancelActionPreview={callbacks.onCancelActionPreview}
              />
            );
          case 'batch_confirmation':
            return (
              <BatchConfirmationCardView
                key={card.id}
                card={card}
                onConfirmBatch={callbacks.onConfirmBatch}
                onCancelBatch={callbacks.onCancelBatch}
              />
            );
          case 'success_undo':
            return (
              <SuccessUndoCardView
                key={card.id}
                card={card}
                onUndo={callbacks.onUndo}
                onNavigateSection={callbacks.onNavigateSection}
              />
            );
          case 'data_summary':
            return (
              <DataSummaryCardView
                key={card.id}
                card={card}
                onNavigateSection={callbacks.onNavigateSection}
              />
            );
          case 'clarification':
            return (
              <ClarificationCardView
                key={card.id}
                card={card}
                onSendQuickReply={callbacks.onSendQuickReply}
              />
            );
          default:
            return null;
        }
      })}
    </View>
  );
}
