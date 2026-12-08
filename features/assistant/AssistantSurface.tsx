import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { AiConversation, AiMessage } from '@/core/db/types';
import { useAppTheme } from '@/core/providers/themeContext';
import { useAppNavigation, type AppSection } from '@/core/providers/navigationContext';
import { Button } from '@/core/ui/Button';
import { Modal } from '@/core/ui/Modal';
import { Text } from '@/core/ui/Text';
import { ValidationError } from '@/core/ui/ValidationError';
import { createId } from '@/lib/id';
import { getActiveAiProfile, hasApiKey, type AiProviderProfile } from './aiProfiles';
import {
  appendConversationMessage,
  clearAllConversations,
  createConversation,
  deleteConversation,
  getConversationMessages,
  listConversations,
  updateMessageCardsJson,
} from './assistantHistory.data';
import { runAssistantTurn } from './assistantRuntime';
import {
  executeAssistantUndo,
  executeConfirmedBatch,
  type BatchExecutionContext,
} from './batchExecutor';
import {
  parseValidatedCardsJson,
  recomputeNutritionTotals,
  type ActionPreviewCard,
  type AssistantCard,
  type BatchConfirmationCard,
  type NumericStepperCard,
  type ProposedActionItem,
  type SuccessUndoCard,
  type UndoDescriptor,
} from './cardSchemas';
import { AssistantCardList } from './AssistantCards';

const ASSISTANT_ACCENT = '#6366f1';

export function AssistantSurface({
  visible,
  onRequestClose,
  onOpenSettings,
  executionContext,
}: {
  visible: boolean;
  onRequestClose: () => void;
  onOpenSettings: () => void;
  executionContext?: BatchExecutionContext;
}) {
  const { tokens } = useAppTheme();
  const { setActiveSection } = useAppNavigation();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [profile, setProfile] = useState<AiProviderProfile | null>(null);
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadState = useCallback(async () => {
    const [activeProf, convs] = await Promise.all([getActiveAiProfile(), listConversations()]);
    setProfile(activeProf);
    setConversations(convs);
    const chosenId =
      activeConversationId && convs.some((c) => c.id === activeConversationId)
        ? activeConversationId
        : (convs[0]?.id ?? null);
    setActiveConversationId(chosenId);
    if (chosenId) {
      setMessages(await getConversationMessages(chosenId));
    } else {
      setMessages([]);
    }
  }, [activeConversationId]);

  useEffect(() => {
    if (!visible) return;
    void Promise.resolve().then(() => loadState());
  }, [visible, loadState]);

  const selectConversation = async (id: string) => {
    setActiveConversationId(id);
    setMessages(await getConversationMessages(id));
    setError(null);
  };

  const handleNewConversation = async () => {
    const conv = await createConversation('New chat');
    setConversations((prev) => [conv, ...prev]);
    setActiveConversationId(conv.id);
    setMessages([]);
    setError(null);
  };

  const handleDeleteConversation = async (id: string) => {
    await deleteConversation(id);
    const next = await listConversations();
    setConversations(next);
    const nextId = next[0]?.id ?? null;
    setActiveConversationId(nextId);
    setMessages(nextId ? await getConversationMessages(nextId) : []);
  };

  const handleClearAll = async () => {
    await clearAllConversations();
    setConversations([]);
    setActiveConversationId(null);
    setMessages([]);
  };

  const updateCardInMessage = async (
    messageId: string,
    cardId: string,
    updater: (card: AssistantCard) => AssistantCard,
  ) => {
    const targetMsg = messages.find((m) => m.id === messageId);
    if (!targetMsg) return;
    const currentCards = parseValidatedCardsJson(targetMsg.cards_json);
    const nextCards = currentCards.map((c) => (c.id === cardId ? updater(c) : c));
    const serialized = JSON.stringify(nextCards);
    await updateMessageCardsJson(messageId, serialized);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, cards_json: serialized } : m)),
    );
  };

  const sendText = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || sending) return;
    if (!profile) {
      setError('Configure an AI provider profile in Settings -> Assistant first.');
      return;
    }
    if (!hasApiKey(profile.id)) {
      setError('API key is not set for the active profile. Add it in Settings -> Assistant.');
      return;
    }

    setSending(true);
    setError(null);
    setDraft('');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let convId = activeConversationId;
      if (!convId) {
        const created = await createConversation(clean.slice(0, 48));
        convId = created.id;
        setActiveConversationId(convId);
        setConversations((prev) => [created, ...prev]);
      }

      const result = await runAssistantTurn({
        conversationId: convId,
        userText: clean,
        profile,
        executionContext,
        signal: controller.signal,
      });

      const refreshed = await getConversationMessages(convId);
      setMessages(refreshed);
      setConversations(await listConversations());

      if (!result.ok) {
        setError(result.error.message);
      }
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  const handleCancelRequest = () => {
    abortRef.current?.abort();
  };

  const handleNavigate = (section: AppSection) => {
    setActiveSection(section);
    onRequestClose();
  };

  const makeCallbacks = (messageId: string) => ({
    onSendQuickReply: (text: string) => {
      void sendText(text);
    },
    onConfirmActionPreview: async (card: ActionPreviewCard, updatedAction: ProposedActionItem) => {
      const res = await executeConfirmedBatch({
        executionToken: card.executionToken,
        items: [updatedAction],
        context: executionContext,
      });
      await updateCardInMessage(messageId, card.id, (c) => {
        if (c.type !== 'action_preview') return c;
        return {
          ...c,
          action: updatedAction,
          state:
            res.status === 'completed' ? 'confirmed' : res.status === 'stale' ? 'stale' : 'failed',
          statusMessage: res.summary,
        };
      });
      if (res.status === 'completed' && activeConversationId) {
        const first = res.outcomes[0];
        const successCard: SuccessUndoCard = {
          type: 'success_undo',
          id: createId('aibatch'),
          title: 'Done',
          summary: res.summary,
          section: first?.section,
          undo: first?.undo,
        };
        await appendConversationMessage({
          conversationId: activeConversationId,
          role: 'assistant',
          content: res.summary,
          cardsJson: JSON.stringify([successCard]),
        });
        setMessages(await getConversationMessages(activeConversationId));
      }
    },
    onCancelActionPreview: (card: ActionPreviewCard) => {
      void updateCardInMessage(messageId, card.id, (c) =>
        c.type === 'action_preview' ? { ...c, state: 'cancelled', statusMessage: 'Cancelled.' } : c,
      );
    },
    onConfirmBatch: async (card: BatchConfirmationCard, isRetry = false) => {
      const res = await executeConfirmedBatch({
        executionToken: card.executionToken,
        items: card.items,
        isRetryOfPartialFailure: isRetry,
        context: executionContext,
      });
      await updateCardInMessage(messageId, card.id, (c) => {
        if (c.type !== 'batch_confirmation') return c;
        const outcomeMap =
          res.status === 'completed' || res.status === 'partial_failure'
            ? new Map(res.outcomes.map((o) => [o.itemId, o]))
            : null;
        return {
          ...c,
          state:
            res.status === 'completed'
              ? 'completed'
              : res.status === 'partial_failure'
                ? 'partial_failure'
                : res.status === 'stale'
                  ? 'stale'
                  : c.state,
          statusMessage: res.summary,
          items: c.items.map((item) => {
            const o = outcomeMap?.get(item.itemId);
            if (!o) return item;
            return { ...item, status: o.status, errorMessage: o.errorMessage };
          }),
        };
      });
    },
    onCancelBatch: (card: BatchConfirmationCard) => {
      void updateCardInMessage(messageId, card.id, (c) =>
        c.type === 'batch_confirmation'
          ? { ...c, state: 'cancelled', statusMessage: 'Batch cancelled.' }
          : c,
      );
    },
    onConfirmNutritionStepper: async (card: NumericStepperCard, quantity: number, unit: string) => {
      const est = card.nutritionEstimate;
      if (!est) return;
      const totals = recomputeNutritionTotals(est.perUnit, quantity);
      const res = await executeConfirmedBatch({
        executionToken: est.executionToken,
        items: [
          {
            itemId: card.id,
            kind: 'log_nutrition_entry',
            title: `Log ${est.foodName}`,
            summary: `${quantity} ${unit} · ${totals.calories} kcal`,
            isEstimate: true,
            payload: {
              foodName: `${est.foodName} (${quantity} ${unit})`,
              mealType: est.mealType,
              ...totals,
            },
          },
        ],
        context: executionContext,
      });
      if (res.status === 'completed') {
        await updateCardInMessage(messageId, card.id, (c) =>
          c.type === 'numeric_stepper' ? { ...c, value: quantity, unit, confirmed: true } : c,
        );
        if (activeConversationId) {
          const first = res.outcomes[0];
          const successCard: SuccessUndoCard = {
            type: 'success_undo',
            id: createId('aibatch'),
            title: 'Meal logged (Estimate)',
            summary: res.summary,
            section: 'calories',
            deepLinkLabel: 'Open Nutrition',
            undo: first?.undo,
          };
          await appendConversationMessage({
            conversationId: activeConversationId,
            role: 'assistant',
            content: res.summary,
            cardsJson: JSON.stringify([successCard]),
          });
          setMessages(await getConversationMessages(activeConversationId));
        }
      } else {
        setError(res.summary);
      }
    },
    onUndo: async (card: SuccessUndoCard, undo: UndoDescriptor) => {
      const res = await executeAssistantUndo(undo);
      if (res.ok) {
        await updateCardInMessage(messageId, card.id, (c) =>
          c.type === 'success_undo' ? { ...c, undone: true, summary: res.message } : c,
        );
      } else {
        setError(res.message);
      }
    },
    onNavigateSection: handleNavigate,
  });

  return (
    <Modal visible={visible} onClose={onRequestClose} title="Assistant">
      <View className={isWide ? 'flex-row gap-4' : 'gap-3'} style={{ minHeight: 420 }}>
        {isWide ? (
          <View
            className="w-56 rounded-2xl border p-2.5"
            style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
          >
            <Button
              label="New chat"
              color={ASSISTANT_ACCENT}
              onPress={() => void handleNewConversation()}
            />
            <ScrollView className="mt-2" style={{ maxHeight: 340 }}>
              {conversations.map((conv) => (
                <View key={conv.id} className="mb-1 flex-row items-center gap-1">
                  <Pressable
                    onPress={() => void selectConversation(conv.id)}
                    accessibilityRole="button"
                    className="flex-1 rounded-xl px-2.5 py-2"
                    style={{
                      backgroundColor:
                        conv.id === activeConversationId ? tokens.chipBackground : 'transparent',
                    }}
                  >
                    <Text variant="caption" numberOfLines={1} style={{ color: tokens.text }}>
                      {conv.title}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleDeleteConversation(conv.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete conversation ${conv.title}`}
                    className="p-1.5"
                  >
                    <MaterialIcons name="delete-outline" size={16} color={tokens.textMuted} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
            {conversations.length > 0 ? (
              <Button label="Clear all" variant="ghost" onPress={() => void handleClearAll()} />
            ) : null}
          </View>
        ) : null}

        <View className="flex-1">
          <View className="flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <Text variant="caption" tone="muted">
              {profile
                ? `${profile.name} · ${profile.modelId}`
                : 'No AI provider configured (off by default)'}
            </Text>
            <View className="flex-row gap-2">
              {!isWide ? (
                <Button
                  label="New chat"
                  variant="ghost"
                  onPress={() => void handleNewConversation()}
                />
              ) : null}
              <Button
                label="Provider settings"
                variant="ghost"
                onPress={() => {
                  onRequestClose();
                  onOpenSettings();
                }}
              />
            </View>
          </View>

          <ValidationError message={error} />

          <ScrollView
            className="rounded-2xl border p-3"
            style={{
              minHeight: 260,
              maxHeight: 380,
              borderColor: tokens.border,
              backgroundColor: tokens.surfaceElevated,
            }}
          >
            {messages.length === 0 ? (
              <View className="items-center justify-center py-8">
                <Text variant="bodyMd" className="font-semibold" style={{ color: tokens.text }}>
                  How can I help today?
                </Text>
                <Text variant="caption" tone="muted" className="mt-1 text-center">
                  Ask for a summary, log a meal estimate, add tasks, update habits, or build a
                  workout routine.
                </Text>
                <View className="mt-3 flex-row flex-wrap justify-center gap-2">
                  {[
                    'How is my day going?',
                    'Summarize my nutrition today',
                    'Add task: Buy milk',
                  ].map((prompt) => (
                    <Pressable
                      key={prompt}
                      onPress={() => void sendText(prompt)}
                      accessibilityRole="button"
                      className="rounded-full border px-3 py-1.5"
                      style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
                    >
                      <Text variant="caption" style={{ color: tokens.text }}>
                        {prompt}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              messages.map((msg) => {
                const cards = parseValidatedCardsJson(msg.cards_json);
                const isUser = msg.role === 'user';
                return (
                  <View key={msg.id} className="mb-3">
                    <View
                      className="rounded-2xl px-3 py-2"
                      style={{
                        alignSelf: isUser ? 'flex-end' : 'flex-start',
                        maxWidth: '92%',
                        backgroundColor: isUser ? ASSISTANT_ACCENT : tokens.surface,
                        borderWidth: isUser ? 0 : 1,
                        borderColor: tokens.border,
                      }}
                    >
                      <Text variant="bodyMd" style={{ color: isUser ? '#ffffff' : tokens.text }}>
                        {msg.content}
                      </Text>
                    </View>
                    {!isUser && cards.length > 0 ? (
                      <AssistantCardList cards={cards} callbacks={makeCallbacks(msg.id)} />
                    ) : null}
                  </View>
                );
              })
            )}
          </ScrollView>

          <View className="mt-3 flex-row items-center gap-2">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              accessibilityLabel="Message assistant"
              placeholder="Ask or command..."
              placeholderTextColor={tokens.textSubtle}
              onSubmitEditing={() => void sendText(draft)}
              editable={!sending}
              className="flex-1 rounded-xl border px-3 py-2.5 text-sm"
              style={{
                minHeight: 44,
                borderColor: tokens.border,
                color: tokens.text,
                backgroundColor: tokens.surface,
              }}
            />
            {sending ? (
              <Button label="Cancel" variant="ghost" onPress={handleCancelRequest} />
            ) : (
              <Button
                label="Send"
                color={ASSISTANT_ACCENT}
                disabled={!draft.trim()}
                onPress={() => void sendText(draft)}
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
