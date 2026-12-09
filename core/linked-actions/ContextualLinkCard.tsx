import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { LinkedActionsEditorSection } from './LinkedActionsEditorSection';
import type {
  LinkedActionEditorRowDraft,
  LinkedActionEditorSourceOption,
} from './linkedActionsEditor.types';
import type { LinkedActionFeature, LinkedActionTriggerType } from './linkedActions.types';

type Props = {
  title: string;
  plainLanguageSummary: string;
  accentColor: string;
  sourceOptions: LinkedActionEditorSourceOption[];
  selectedSourceKey: string;
  rows: LinkedActionEditorRowDraft[];
  onRowsChange: (rows: LinkedActionEditorRowDraft[]) => void;
  allowedTargetFeatures?: LinkedActionFeature[];
  allowedTriggerTypes?: LinkedActionTriggerType[];
};

/**
 * Plain-language contextual link card with progressive disclosure (M3 Task 2.1/2.2).
 * Shows an immediate human-readable outcome summary while keeping multi-rule
 * authoring and unsupported-legacy-rule diagnostics inside an expandable drawer.
 */
export function ContextualLinkCard({
  title,
  plainLanguageSummary,
  accentColor,
  sourceOptions,
  selectedSourceKey,
  rows,
  onRowsChange,
  allowedTargetFeatures,
  allowedTriggerTypes,
}: Props) {
  const { tokens } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  const activeCount = rows.filter((r) => !r.isUnsupported).length;
  const unsupportedCount = rows.filter((r) => r.isUnsupported).length;

  return (
    <View
      className="rounded-2xl border p-3"
      style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
    >
      <View className="flex-row items-center justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
            {title}
          </Text>
          <Text className="mt-0.5 text-xs" style={{ color: tokens.textMuted }}>
            {activeCount > 0
              ? `${activeCount} active link${activeCount === 1 ? '' : 's'} · ${plainLanguageSummary}`
              : plainLanguageSummary}
          </Text>
          {unsupportedCount > 0 ? (
            <Text className="mt-1 text-xs" style={{ color: tokens.warningText }}>
              {unsupportedCount} legacy rule{unsupportedCount === 1 ? '' : 's'} need cleanup.
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={() => setExpanded((prev) => !prev)}
          accessibilityRole="button"
          accessibilityLabel={expanded ? `Hide ${title}` : `Configure ${title}`}
          className="rounded-full border px-3 py-1.5"
          style={{ borderColor: accentColor, backgroundColor: tokens.surface }}
        >
          <Text className="text-xs font-semibold" style={{ color: accentColor }}>
            {expanded ? 'Hide' : activeCount > 0 ? 'Edit links' : 'Add link'}
          </Text>
        </Pressable>
      </View>
      {expanded ? (
        <View className="mt-3 border-t pt-3" style={{ borderColor: tokens.border }}>
          <LinkedActionsEditorSection
            sourceOptions={sourceOptions}
            selectedSourceKey={selectedSourceKey}
            rows={rows}
            onRowsChange={onRowsChange}
            allowedTargetFeatures={allowedTargetFeatures}
            allowedTriggerTypes={allowedTriggerTypes}
          />
        </View>
      ) : null}
    </View>
  );
}
