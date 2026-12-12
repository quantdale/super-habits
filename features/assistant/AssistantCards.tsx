import React, { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { MODULE_TILES } from '@/constants/sectionColors';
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

function CardShell({ children, borderColor }: { children: React.ReactNode; borderColor?: string }) {
  const { tokens } = useAppTheme();
  return (
    <View
      style={{
        marginTop: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: borderColor ?? tokens.border,
        backgroundColor: tokens.surface,
        padding: 14,
      }}
    >
      {children}
    </View>
  );
}

function StatusPill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'warning' | 'success' | 'danger';
}) {
  const { tokens } = useAppTheme();
  const palette =
    tone === 'warning'
      ? { bg: tokens.warningBackground, border: tokens.warningBorder, fg: tokens.warningText }
      : tone === 'success'
        ? { bg: tokens.successBackground, border: tokens.successBorder, fg: tokens.successText }
        : tone === 'danger'
          ? { bg: tokens.dangerBackground, border: tokens.dangerBorder, fg: tokens.dangerText }
          : { bg: tokens.surfaceElevated, border: tokens.border, fg: tokens.textMuted };

  return (
    <View
      style={{
        borderRadius: 999,
        borderWidth: 1,
        borderColor: palette.border,
        backgroundColor: palette.bg,
        paddingHorizontal: 9,
        paddingVertical: 3,
      }}
    >
      <Text variant="caption" style={{ color: palette.fg, fontSize: 11, fontWeight: '800' }}>
        {label}
      </Text>
    </View>
  );
}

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
    <CardShell>
      <Text variant="bodyMd" style={{ color: tokens.text, fontWeight: '800' }}>
        {card.title}
      </Text>
      {card.subtitle ? (
        <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
          {card.subtitle}
        </Text>
      ) : null}
      <View style={{ marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {card.options.map((opt) => {
          const isPicked = selected.includes(opt.value);
          return (
            <Pressable
              key={opt.id}
              onPress={() => toggle(opt.value)}
              accessibilityRole="button"
              accessibilityLabel={opt.label}
              accessibilityState={{ selected: isPicked }}
              style={({ pressed }) => ({
                minHeight: 44,
                minWidth: 44,
                justifyContent: 'center',
                borderRadius: 999,
                borderWidth: 1,
                borderColor: isPicked ? MODULE_TILES.assistant.onTileFill : tokens.border,
                backgroundColor: isPicked
                  ? MODULE_TILES.assistant.tile
                  : pressed
                    ? tokens.surfaceHover
                    : tokens.surfaceElevated,
                paddingHorizontal: 14,
                paddingVertical: 8,
              })}
            >
              <Text
                variant="caption"
                style={{
                  color: isPicked ? MODULE_TILES.assistant.ink : tokens.text,
                  fontWeight: '700',
                }}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {card.multiSelect && selected.length > 0 ? (
        <View style={{ marginTop: 12 }}>
          <Button
            label={`Apply selected (${selected.length})`}
            size="sm"
            color={MODULE_TILES.assistant.onTileFill}
            onPress={() => onSendQuickReply(selected.join(', '))}
          />
        </View>
      ) : null}
    </CardShell>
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
    <CardShell>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <Text variant="bodyMd" style={{ color: tokens.text, fontWeight: '800', flex: 1 }}>
          {card.title}
        </Text>
        {card.nutritionEstimate ? <StatusPill label="Estimate" tone="warning" /> : null}
      </View>
      {card.subtitle ? (
        <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
          {card.subtitle}
        </Text>
      ) : null}

      {card.unitOptions && card.unitOptions.length > 0 ? (
        <View style={{ marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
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
                accessibilityState={{ selected: active }}
                style={{
                  minHeight: 44,
                  minWidth: 44,
                  justifyContent: 'center',
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: active ? MODULE_TILES.nutrition.onTileFill : tokens.border,
                  backgroundColor: active ? MODULE_TILES.nutrition.tile : tokens.surfaceElevated,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                }}
              >
                <Text
                  variant="caption"
                  style={{
                    color: active ? MODULE_TILES.nutrition.ink : tokens.text,
                    fontWeight: '700',
                  }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={{ marginTop: 12 }}>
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
          style={{
            marginTop: 10,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: tokens.border,
            backgroundColor: tokens.surfaceElevated,
            paddingHorizontal: 12,
            paddingVertical: 10,
          }}
        >
          <Text variant="bodyMd" style={{ color: tokens.text, fontWeight: '800' }}>
            {totals.calories} kcal
          </Text>
          <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
            Protein {totals.protein}g · Carbs {totals.carbs}g · Fat {totals.fats}g
          </Text>
        </View>
      ) : null}

      <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {card.confirmed ? (
          <StatusPill label="Logged" tone="success" />
        ) : card.nutritionEstimate ? (
          <Button
            label={submitting ? 'Logging...' : 'Confirm & log'}
            size="sm"
            color={MODULE_TILES.nutrition.onTileFill}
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
            size="sm"
            color={MODULE_TILES.assistant.onTileFill}
            onPress={() => onSendQuickReply(`${safeQty} ${unit}`)}
          />
        )}
      </View>
    </CardShell>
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
    <CardShell>
      <Text variant="bodyMd" style={{ color: tokens.text, fontWeight: '800' }}>
        {card.title}
      </Text>
      <View style={{ marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {[
          { label: 'Today', value: today },
          { label: 'Tomorrow', value: tomorrow },
          { label: 'Next week', value: nextWeek },
        ].map((preset) => {
          const active = dateKey === preset.value;
          return (
            <Pressable
              key={preset.label}
              onPress={() => setDateKey(preset.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={{
                minHeight: 44,
                minWidth: 44,
                justifyContent: 'center',
                borderRadius: 999,
                borderWidth: 1,
                borderColor: active ? MODULE_TILES.assistant.onTileFill : tokens.border,
                backgroundColor: active ? MODULE_TILES.assistant.tile : tokens.surfaceElevated,
                paddingHorizontal: 14,
                paddingVertical: 8,
              }}
            >
              <Text
                variant="caption"
                style={{
                  color: active ? MODULE_TILES.assistant.ink : tokens.text,
                  fontWeight: '700',
                }}
              >
                {preset.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ marginTop: 10, flexDirection: 'row', gap: 8 }}>
        <TextInput
          value={dateKey}
          onChangeText={setDateKey}
          accessibilityLabel="Date (YYYY-MM-DD)"
          placeholder="YYYY-MM-DD"
          placeholderTextColor={tokens.textSubtle}
          style={{
            flex: 1,
            minHeight: 44,
            minWidth: 0,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: tokens.border,
            color: tokens.text,
            backgroundColor: tokens.surfaceElevated,
            paddingHorizontal: 12,
            paddingVertical: 8,
            fontSize: 14,
          }}
        />
        {card.includeTime ? (
          <TextInput
            value={timeValue}
            onChangeText={setTimeValue}
            accessibilityLabel="Time (HH:MM)"
            placeholder="09:00"
            placeholderTextColor={tokens.textSubtle}
            style={{
              width: 96,
              minHeight: 44,
              minWidth: 0,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: tokens.border,
              color: tokens.text,
              backgroundColor: tokens.surfaceElevated,
              paddingHorizontal: 12,
              paddingVertical: 8,
              fontSize: 14,
            }}
          />
        ) : null}
      </View>
      <View style={{ marginTop: 10 }}>
        <Button
          label="Confirm date"
          size="sm"
          color={MODULE_TILES.assistant.onTileFill}
          onPress={() =>
            onSendQuickReply(card.includeTime ? `${dateKey} at ${timeValue}` : dateKey)
          }
        />
      </View>
    </CardShell>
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

  const statusTone =
    card.state === 'confirmed'
      ? 'success'
      : card.state === 'failed'
        ? 'danger'
        : card.state === 'cancelled' || card.state === 'stale'
          ? 'neutral'
          : 'warning';

  const statusLabel =
    card.state === 'confirmed'
      ? 'Applied'
      : card.state === 'failed'
        ? 'Failed'
        : card.state === 'cancelled'
          ? 'Cancelled'
          : card.state === 'stale'
            ? 'Outdated'
            : 'Needs confirmation';

  return (
    <CardShell>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <Text variant="bodyMd" style={{ color: tokens.text, fontWeight: '800', flex: 1 }}>
          {card.title}
        </Text>
        <StatusPill label={statusLabel} tone={statusTone} />
      </View>
      {card.subtitle ? (
        <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
          {card.subtitle}
        </Text>
      ) : null}

      <View
        style={{
          marginTop: 10,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: tokens.border,
          backgroundColor: tokens.surfaceElevated,
          paddingHorizontal: 12,
          paddingVertical: 10,
        }}
      >
        <Text variant="bodyMd" style={{ color: tokens.text }}>
          {card.action.summary}
        </Text>
      </View>

      {editableTitleKey && isPending ? (
        <TextInput
          value={editedName}
          onChangeText={setEditedName}
          accessibilityLabel="Edit preview title"
          style={{
            marginTop: 10,
            minHeight: 44,
            minWidth: 0,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: tokens.border,
            color: tokens.text,
            backgroundColor: tokens.surfaceElevated,
            paddingHorizontal: 12,
            paddingVertical: 8,
            fontSize: 14,
          }}
        />
      ) : null}

      {card.statusMessage ? (
        <Text
          variant="caption"
          style={{ marginTop: 8, color: tokens.textMuted, fontWeight: '600' }}
        >
          {card.statusMessage}
        </Text>
      ) : null}

      {isPending ? (
        <View style={{ marginTop: 12, flexDirection: 'row', gap: 8 }}>
          <Button
            label={busy ? 'Applying...' : 'Confirm'}
            size="sm"
            color={MODULE_TILES.assistant.onTileFill}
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
            variant="secondary"
            size="sm"
            disabled={busy}
            onPress={() => onCancelActionPreview(card)}
          />
        </View>
      ) : null}

      {isFailed ? (
        <View style={{ marginTop: 12, flexDirection: 'row', gap: 8 }}>
          <Button
            label={busy ? 'Retrying...' : 'Retry failed action'}
            size="sm"
            color={MODULE_TILES.assistant.onTileFill}
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void onConfirmActionPreview(card, card.action, true).finally(() => setBusy(false));
            }}
          />
        </View>
      ) : null}
    </CardShell>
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

  const statusTone =
    card.state === 'completed'
      ? 'success'
      : card.state === 'partial_failure'
        ? 'danger'
        : card.state === 'cancelled'
          ? 'neutral'
          : 'warning';

  const statusLabel =
    card.state === 'completed'
      ? 'Completed'
      : card.state === 'partial_failure'
        ? 'Partial failure'
        : card.state === 'cancelled'
          ? 'Cancelled'
          : `${card.items.length} actions`;

  return (
    <CardShell>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <Text variant="bodyMd" style={{ color: tokens.text, fontWeight: '800', flex: 1 }}>
          {card.title}
        </Text>
        <StatusPill label={statusLabel} tone={statusTone} />
      </View>
      {card.subtitle ? (
        <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
          {card.subtitle}
        </Text>
      ) : null}

      <View style={{ marginTop: 10, gap: 6 }}>
        {card.items.map((item, idx) => (
          <View
            key={item.itemId}
            style={{
              borderRadius: 12,
              borderWidth: 1,
              borderColor: tokens.border,
              backgroundColor: tokens.surfaceElevated,
              paddingHorizontal: 12,
              paddingVertical: 9,
            }}
          >
            <Text variant="caption" style={{ color: tokens.text, fontWeight: '700' }}>
              {idx + 1}. {item.title}
              {item.status && item.status !== 'pending' ? ` (${item.status})` : ''}
            </Text>
            <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
              {item.errorMessage ?? item.summary}
            </Text>
          </View>
        ))}
      </View>

      {card.statusMessage ? (
        <Text
          variant="caption"
          style={{ marginTop: 8, color: tokens.textMuted, fontWeight: '600' }}
        >
          {card.statusMessage}
        </Text>
      ) : null}

      {card.state === 'pending' ? (
        <View style={{ marginTop: 12, flexDirection: 'row', gap: 8 }}>
          <Button
            label={busy ? 'Applying...' : `Confirm all (${card.items.length})`}
            size="sm"
            color={MODULE_TILES.assistant.onTileFill}
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void onConfirmBatch(card, false).finally(() => setBusy(false));
            }}
          />
          <Button
            label="Cancel"
            variant="secondary"
            size="sm"
            disabled={busy}
            onPress={() => onCancelBatch(card)}
          />
        </View>
      ) : null}

      {card.state === 'partial_failure' ? (
        <View style={{ marginTop: 12, flexDirection: 'row', gap: 8 }}>
          <Button
            label={busy ? 'Retrying...' : 'Retry failed items'}
            size="sm"
            color={MODULE_TILES.assistant.onTileFill}
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void onConfirmBatch(card, true).finally(() => setBusy(false));
            }}
          />
        </View>
      ) : null}
    </CardShell>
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
    <CardShell borderColor={card.undone ? tokens.border : tokens.successBorder}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MaterialIcons
          name={card.undone ? 'undo' : 'check-circle'}
          size={18}
          color={card.undone ? tokens.textMuted : tokens.successText}
        />
        <Text variant="bodyMd" style={{ color: tokens.text, fontWeight: '800', flex: 1 }}>
          {card.undone ? `${card.title} (undone)` : card.title}
        </Text>
      </View>
      <Text variant="caption" tone="muted" style={{ marginTop: 4 }}>
        {card.summary}
      </Text>
      {(card.undo && !card.undone) || card.section ? (
        <View style={{ marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {card.undo && !card.undone ? (
            <Button
              label={undoing ? 'Undoing...' : 'Undo'}
              variant="secondary"
              size="sm"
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
              size="sm"
              onPress={() => onNavigateSection(card.section!)}
            />
          ) : null}
        </View>
      ) : null}
    </CardShell>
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
    <CardShell>
      <Text variant="bodyMd" style={{ color: tokens.text, fontWeight: '800' }}>
        {card.title}
      </Text>
      {card.subtitle ? (
        <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
          {card.subtitle}
        </Text>
      ) : null}
      <View style={{ marginTop: 10, gap: 10 }}>
        {card.metrics.map((metric) => (
          <View key={metric.label}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <Text variant="caption" style={{ color: tokens.textMuted }}>
                {metric.label}
              </Text>
              <Text variant="caption" style={{ color: tokens.text, fontWeight: '800' }}>
                {metric.valueText}
              </Text>
            </View>
            {typeof metric.ratio === 'number' ? (
              <View
                style={{
                  marginTop: 5,
                  height: 6,
                  overflow: 'hidden',
                  borderRadius: 999,
                  backgroundColor: tokens.surfaceSunken,
                }}
              >
                <View
                  style={{
                    height: '100%',
                    borderRadius: 999,
                    width: `${Math.max(0, Math.min(100, Math.round(metric.ratio * 100)))}%`,
                    backgroundColor: MODULE_TILES.assistant.onTileFill,
                  }}
                />
              </View>
            ) : null}
          </View>
        ))}
      </View>
      {card.section ? (
        <View style={{ marginTop: 10 }}>
          <Button
            label="Open section"
            variant="ghost"
            size="sm"
            onPress={() => onNavigateSection(card.section!)}
          />
        </View>
      ) : null}
    </CardShell>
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
    <CardShell>
      <Text variant="bodyMd" style={{ color: tokens.text, fontWeight: '700' }}>
        {card.prompt}
      </Text>
      {card.quickReplies.length > 0 ? (
        <View style={{ marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {card.quickReplies.map((reply) => (
            <Pressable
              key={reply}
              onPress={() => onSendQuickReply(reply)}
              accessibilityRole="button"
              style={({ pressed }) => ({
                minHeight: 44,
                minWidth: 44,
                justifyContent: 'center',
                borderRadius: 999,
                borderWidth: 1,
                borderColor: tokens.border,
                backgroundColor: pressed ? tokens.surfaceHover : tokens.surfaceElevated,
                paddingHorizontal: 14,
                paddingVertical: 8,
              })}
            >
              <Text variant="caption" style={{ color: tokens.text, fontWeight: '700' }}>
                {reply}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {card.allowFreeText ? (
        <Text variant="caption" tone="muted" style={{ marginTop: 8 }}>
          Or type your own answer below.
        </Text>
      ) : null}
    </CardShell>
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
    <View style={{ marginTop: 2 }}>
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
