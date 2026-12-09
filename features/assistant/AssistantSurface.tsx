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
  getConversationMessageById,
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
  applyActionPreviewExecutionResult,
  applyBatchConfirmationExecutionResult,
  parseValidatedCardsJson,
  recomputeNutritionTotals,
  type ActionPreviewCard,
  type AssistantCard,
  type BatchConfirmationCard,
  type NumericStepperCard,
  type NutritionPerUnitEstimate,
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
  const activeConversationIdRef = useRef<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const messagesRef = useRef<AiMessage[]>([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  const [draft, setDraft] = useState('');
  const [pendingConvIds, setPendingConvIds] = useState<string[]>([]);
  const pendingConvIdsRef = useRef<Set<string>>(new Set());
  const [creatingInitialConv, setCreatingInitialConv] = useState(false);
  const creatingInitialConvRef = useRef(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const creatingConvAbortRef = useRef<AbortController | null>(null);
  const viewEpochRef = useRef(0);
  const isMountedRef = useRef(true);

  const setActiveConvId = useCallback((nextId: string | null) => {
    activeConversationIdRef.current = nextId;
    setActiveConversationId(nextId);
  }, []);

  const addPendingConv = useCallback((convId: string) => {
    pendingConvIdsRef.current.add(convId);
    if (isMountedRef.current) {
      setPendingConvIds(Array.from(pendingConvIdsRef.current));
    }
  }, []);

  const removePendingConv = useCallback((convId: string) => {
    pendingConvIdsRef.current.delete(convId);
    if (isMountedRef.current) {
      setPendingConvIds(Array.from(pendingConvIdsRef.current));
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const abortMap = abortControllersRef.current;
    return () => {
      isMountedRef.current = false;
      creatingConvAbortRef.current?.abort();
      for (const controller of abortMap.values()) {
        controller.abort();
      }
    };
  }, []);

  const loadState = useCallback(async () => {
    const epochAtStart = viewEpochRef.current;
    const [activeProf, convs] = await Promise.all([getActiveAiProfile(), listConversations()]);
    if (!isMountedRef.current) return;
    setProfile(activeProf);
    setConversations(convs);
    if (viewEpochRef.current !== epochAtStart) return;
    const currentId = activeConversationIdRef.current;
    const chosenId =
      currentId && convs.some((c) => c.id === currentId) ? currentId : (convs[0]?.id ?? null);
    setActiveConvId(chosenId);
    if (chosenId) {
      const loaded = await getConversationMessages(chosenId);
      if (
        isMountedRef.current &&
        viewEpochRef.current === epochAtStart &&
        activeConversationIdRef.current === chosenId
      ) {
        setMessages(loaded);
      }
    } else if (viewEpochRef.current === epochAtStart) {
      setMessages([]);
    }
  }, [setActiveConvId]);

  useEffect(() => {
    if (!visible) return;
    void Promise.resolve().then(() => loadState());
  }, [visible, loadState]);

  const handleRequestClose = () => {
    setHistoryOpen(false);
    onRequestClose();
  };

  const selectConversation = async (id: string) => {
    viewEpochRef.current += 1;
    setActiveConvId(id);
    setError(null);
    setHistoryOpen(false);
    const loaded = await getConversationMessages(id);
    if (isMountedRef.current && activeConversationIdRef.current === id) {
      setMessages(loaded);
    }
  };

  const handleNewConversation = async () => {
    const myEpoch = ++viewEpochRef.current;
    setError(null);
    setHistoryOpen(false);
    const conv = await createConversation('New chat');
    if (!isMountedRef.current) return;
    setConversations((prev) => [conv, ...prev]);
    if (viewEpochRef.current === myEpoch) {
      setActiveConvId(conv.id);
      setMessages([]);
    }
  };

  const handleDeleteConversation = async (id: string) => {
    const myEpoch = ++viewEpochRef.current;
    abortControllersRef.current.get(id)?.abort();
    await deleteConversation(id);
    const next = await listConversations();
    if (!isMountedRef.current) return;
    setConversations(next);
    if (activeConversationIdRef.current === id && viewEpochRef.current === myEpoch) {
      const nextId = next[0]?.id ?? null;
      setActiveConvId(nextId);
      setError(null);
      if (nextId) {
        const loaded = await getConversationMessages(nextId);
        if (isMountedRef.current && activeConversationIdRef.current === nextId) {
          setMessages(loaded);
        }
      } else {
        setMessages([]);
      }
    }
  };

  const handleClearAll = async () => {
    viewEpochRef.current += 1;
    creatingConvAbortRef.current?.abort();
    for (const controller of abortControllersRef.current.values()) {
      controller.abort();
    }
    setActiveConvId(null);
    setConversations([]);
    setMessages([]);
    setError(null);
    setHistoryOpen(false);
    await clearAllConversations();
    if (!isMountedRef.current) return;
    setConversations(await listConversations());
  };

  const updateCardInMessage = async (
    messageId: string,
    cardId: string,
    updater: (card: AssistantCard) => AssistantCard,
  ) => {
    const targetMsg =
      (await getConversationMessageById(messageId)) ??
      messagesRef.current.find((m) => m.id === messageId);
    if (!targetMsg) return;
    const currentCards = parseValidatedCardsJson(targetMsg.cards_json);
    const nextCards = currentCards.map((c) => (c.id === cardId ? updater(c) : c));
    const serialized = JSON.stringify(nextCards);
    await updateMessageCardsJson(messageId, serialized);
    if (!isMountedRef.current || activeConversationIdRef.current !== targetMsg.conversation_id) {
      return;
    }
    messagesRef.current = messagesRef.current.map((m) =>
      m.id === messageId ? { ...m, cards_json: serialized } : m,
    );
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, cards_json: serialized } : m)),
    );
  };

  const sendText = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean) return;
    const currentId = activeConversationIdRef.current;
    if (currentId === null && creatingInitialConvRef.current) return;
    if (currentId !== null && pendingConvIdsRef.current.has(currentId)) return;

    if (!profile) {
      setError('Configure an AI provider profile in Settings -> Assistant first.');
      return;
    }
    if (!hasApiKey(profile.id)) {
      setError('API key is not set for the active profile. Add it in Settings -> Assistant.');
      return;
    }

    setError(null);
    setDraft('');

    let targetConvId = currentId;
    if (!targetConvId) {
      creatingInitialConvRef.current = true;
      setCreatingInitialConv(true);
      const convController = new AbortController();
      creatingConvAbortRef.current = convController;
      try {
        const created = await createConversation(clean.slice(0, 48));
        if (!isMountedRef.current || convController.signal.aborted) {
          return;
        }
        targetConvId = created.id;
        setConversations((prev) => [created, ...prev]);
        if (activeConversationIdRef.current === null) {
          setActiveConvId(created.id);
        }
      } finally {
        if (creatingConvAbortRef.current === convController) {
          creatingConvAbortRef.current = null;
        }
        creatingInitialConvRef.current = false;
        if (isMountedRef.current) {
          setCreatingInitialConv(false);
        }
      }
    }

    if (!targetConvId) return;
    if (pendingConvIdsRef.current.has(targetConvId)) return;

    const controller = new AbortController();
    abortControllersRef.current.set(targetConvId, controller);
    addPendingConv(targetConvId);

    try {
      const result = await runAssistantTurn({
        conversationId: targetConvId,
        userText: clean,
        profile,
        executionContext,
        signal: controller.signal,
      });

      if (!isMountedRef.current) return;
      const nextConversations = await listConversations();
      if (!isMountedRef.current) return;
      setConversations(nextConversations);

      if (activeConversationIdRef.current === targetConvId) {
        const refreshed = await getConversationMessages(targetConvId);
        if (isMountedRef.current && activeConversationIdRef.current === targetConvId) {
          setMessages(refreshed);
          if (!result.ok) {
            setError(result.error.message);
          }
        }
      }
    } finally {
      if (abortControllersRef.current.get(targetConvId) === controller) {
        abortControllersRef.current.delete(targetConvId);
      }
      removePendingConv(targetConvId);
    }
  };

  const handleCancelRequest = () => {
    const currentId = activeConversationIdRef.current;
    if (currentId) {
      abortControllersRef.current.get(currentId)?.abort();
    } else {
      creatingConvAbortRef.current?.abort();
    }
  };

  const handleNavigate = (section: AppSection) => {
    setActiveSection(section);
    handleRequestClose();
  };

  const sending =
    (activeConversationId === null && creatingInitialConv) ||
    (activeConversationId !== null && pendingConvIds.includes(activeConversationId));

  const makeCallbacks = (messageId: string, conversationId: string) => ({
    onSendQuickReply: (text: string) => {
      void sendText(text);
    },
    onConfirmActionPreview: async (
      card: ActionPreviewCard,
      updatedAction: ProposedActionItem,
      isRetry = card.state === 'failed',
    ) => {
      const res = await executeConfirmedBatch({
        executionToken: card.executionToken,
        items: [updatedAction],
        isRetryOfPartialFailure: isRetry,
        context: executionContext,
      });
      await updateCardInMessage(messageId, card.id, (c) =>
        c.type === 'action_preview' ? applyActionPreviewExecutionResult(c, updatedAction, res) : c,
      );
      if (res.status === 'completed' && conversationId) {
        const first = res.outcomes[0];
        const successCard: SuccessUndoCard = {
          type: 'success_undo',
          id: createId('aibatch'),
          title: 'Done',
          summary: res.summary,
          section: first?.section,
          undo: first?.undo,
        };
        const saved = await appendConversationMessage({
          conversationId,
          role: 'assistant',
          content: res.summary,
          cardsJson: JSON.stringify([successCard]),
        });
        if (saved && isMountedRef.current && activeConversationIdRef.current === conversationId) {
          const refreshed = await getConversationMessages(conversationId);
          if (isMountedRef.current && activeConversationIdRef.current === conversationId) {
            setMessages(refreshed);
          }
        }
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
      await updateCardInMessage(messageId, card.id, (c) =>
        c.type === 'batch_confirmation' ? applyBatchConfirmationExecutionResult(c, res) : c,
      );
      if (
        (res.status === 'completed' || res.status === 'partial_failure') &&
        conversationId &&
        Array.isArray(res.outcomes)
      ) {
        const undoCards: SuccessUndoCard[] = res.outcomes
          .filter(
            (outcome) =>
              outcome.status === 'succeeded' &&
              outcome.detailedStatus === 'succeeded' &&
              Boolean(outcome.undo),
          )
          .map((outcome) => {
            const matchedItem = card.items.find((item) => item.itemId === outcome.itemId);
            return {
              type: 'success_undo',
              id: createId('aibatch'),
              title: matchedItem?.title ?? 'Done',
              summary: outcome.summary,
              section: outcome.section,
              undo: outcome.undo,
            };
          });
        if (undoCards.length > 0) {
          const saved = await appendConversationMessage({
            conversationId,
            role: 'assistant',
            content:
              undoCards.length === 1
                ? undoCards[0].summary
                : `${undoCards.length} batch actions can be undone below.`,
            cardsJson: JSON.stringify(undoCards),
          });
          if (saved && isMountedRef.current && activeConversationIdRef.current === conversationId) {
            const refreshed = await getConversationMessages(conversationId);
            if (isMountedRef.current && activeConversationIdRef.current === conversationId) {
              setMessages(refreshed);
            }
          }
        }
      }
    },
    onCancelBatch: (card: BatchConfirmationCard) => {
      void updateCardInMessage(messageId, card.id, (c) =>
        c.type === 'batch_confirmation'
          ? { ...c, state: 'cancelled', statusMessage: 'Batch cancelled.' }
          : c,
      );
    },
    onConfirmNutritionStepper: async (
      card: NumericStepperCard,
      quantity: number,
      unit: string,
      selectedPerUnit?: NutritionPerUnitEstimate,
    ) => {
      const est = card.nutritionEstimate;
      if (!est) return;
      const effectivePerUnit = selectedPerUnit ?? est.perUnit;
      const totals = recomputeNutritionTotals(effectivePerUnit, quantity);
      const nutritionItems: ProposedActionItem[] = [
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
      ];
      let res = await executeConfirmedBatch({
        executionToken: est.executionToken,
        items: nutritionItems,
        context: executionContext,
      });
      if (
        res.status === 'already_executed' &&
        (res.priorStatus === 'failed' || res.priorStatus === 'partial_failure')
      ) {
        res = await executeConfirmedBatch({
          executionToken: est.executionToken,
          items: nutritionItems,
          isRetryOfPartialFailure: true,
          context: executionContext,
        });
      }
      if (
        res.status === 'completed' ||
        (res.status === 'already_executed' && res.priorStatus === 'completed')
      ) {
        await updateCardInMessage(messageId, card.id, (c) =>
          c.type === 'numeric_stepper' ? { ...c, value: quantity, unit, confirmed: true } : c,
        );
        if (res.status === 'completed' && conversationId) {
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
          const saved = await appendConversationMessage({
            conversationId,
            role: 'assistant',
            content: res.summary,
            cardsJson: JSON.stringify([successCard]),
          });
          if (saved && isMountedRef.current && activeConversationIdRef.current === conversationId) {
            const refreshed = await getConversationMessages(conversationId);
            if (isMountedRef.current && activeConversationIdRef.current === conversationId) {
              setMessages(refreshed);
            }
          }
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
      } else if (res.status === 'skipped_modified') {
        await updateCardInMessage(messageId, card.id, (c) =>
          c.type === 'success_undo' ? { ...c, undo: undefined, summary: res.message } : c,
        );
        setError(res.message);
      } else {
        setError(res.message);
      }
    },
    onNavigateSection: handleNavigate,
  });

  const renderConversationRows = (closeDrawerOnSelect: boolean) =>
    conversations.map((conv) => (
      <View key={conv.id} className="mb-1 flex-row items-center gap-1">
        <Pressable
          onPress={() => {
            void selectConversation(conv.id);
            if (closeDrawerOnSelect) setHistoryOpen(false);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: conv.id === activeConversationId }}
          className="min-w-0 flex-1 justify-center rounded-xl px-3 py-2"
          style={{
            minHeight: 44,
            minWidth: 44,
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
          className="items-center justify-center rounded-xl"
          style={{ minWidth: 44, minHeight: 44 }}
        >
          <MaterialIcons name="delete-outline" size={20} color={tokens.textMuted} />
        </Pressable>
      </View>
    ));

  return (
    <Modal visible={visible} onClose={handleRequestClose} title="Assistant" maxWidth={820}>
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
              {renderConversationRows(false)}
            </ScrollView>
            {conversations.length > 0 ? (
              <Button label="Clear all" variant="ghost" onPress={() => void handleClearAll()} />
            ) : null}
          </View>
        ) : null}

        <View className="flex-1" style={{ minWidth: 0 }}>
          <View className="flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <Text variant="caption" tone="muted" className="min-w-0 shrink">
              {profile
                ? `${profile.name} · ${profile.modelId}`
                : 'No AI provider configured (off by default)'}
            </Text>
            <View className="flex-row flex-wrap items-center gap-2">
              {!isWide ? (
                <>
                  <Button
                    label="History"
                    variant={historyOpen ? 'secondary' : 'ghost'}
                    size="sm"
                    onPress={() => setHistoryOpen((prev) => !prev)}
                  />
                  <Button
                    label="New chat"
                    variant="ghost"
                    size="sm"
                    onPress={() => void handleNewConversation()}
                  />
                </>
              ) : null}
              <Button
                label="Provider settings"
                variant="ghost"
                size={isWide ? 'md' : 'sm'}
                onPress={() => {
                  handleRequestClose();
                  onOpenSettings();
                }}
              />
            </View>
          </View>

          {!isWide && historyOpen ? (
            <View
              accessibilityLabel="Conversation history"
              className="mb-2 rounded-2xl border p-2.5"
              style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
            >
              <View className="mb-1.5 flex-row flex-wrap items-center justify-between gap-2">
                <Text variant="caption" className="font-bold" style={{ color: tokens.text }}>
                  Saved conversations ({conversations.length})
                </Text>
                {conversations.length > 0 ? (
                  <Button
                    label="Clear all"
                    variant="ghost"
                    size="sm"
                    onPress={() => void handleClearAll()}
                  />
                ) : null}
              </View>
              {conversations.length === 0 ? (
                <Text variant="caption" tone="muted" className="py-2">
                  No saved conversations yet.
                </Text>
              ) : (
                <ScrollView style={{ maxHeight: 168 }}>{renderConversationRows(true)}</ScrollView>
              )}
            </View>
          ) : null}

          <ValidationError message={error} />

          <ScrollView
            className="rounded-2xl border p-3"
            style={{
              minHeight: !isWide && historyOpen ? 180 : 260,
              maxHeight: !isWide && historyOpen ? 240 : 380,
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
                      className="justify-center rounded-full border px-3.5 py-2"
                      style={{
                        minHeight: 44,
                        minWidth: 44,
                        borderColor: tokens.border,
                        backgroundColor: tokens.surface,
                      }}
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
                      <AssistantCardList
                        cards={cards}
                        callbacks={makeCallbacks(msg.id, msg.conversation_id)}
                      />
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
                minWidth: 0,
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
