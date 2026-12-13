import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { MODULE_TILES } from '@/constants/sectionColors';
import type { AiConversation, AiMessage } from '@/core/db/types';
import { useAppTheme } from '@/core/providers/themeContext';
import { useAppNavigation, type AppSection } from '@/core/providers/navigationContext';
import { Button } from '@/core/ui/Button';
import { Text } from '@/core/ui/Text';
import { ValidationError } from '@/core/ui/ValidationError';
import { createId } from '@/lib/id';
import {
  getActiveAiProfile,
  hasApiKey,
  subscribeAiProfilesChanged,
  type AiProviderProfile,
} from './aiProfiles';
import {
  appendConversationMessage,
  clearAllConversations,
  createConversation,
  deleteConversation,
  getConversationMessages,
  listConversations,
  updateCardInConversationMessage,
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

const STARTER_SUGGESTIONS: readonly string[] = [
  'Plan my day',
  'Log a meal',
  'Create a workout',
  'Review my progress',
  'Organize my pending tasks',
  'Estimate calories and macros',
];

const CHAT_MAX_WIDTH = 760;

export function AssistantSurface({
  visible,
  onRequestClose: _onRequestClose,
  onOpenSettings,
  executionContext,
  inline = false,
}: {
  visible: boolean;
  onRequestClose: () => void;
  onOpenSettings: () => void;
  executionContext?: BatchExecutionContext;
  inline?: boolean;
}) {
  const { tokens } = useAppTheme();
  const { setActiveSection } = useAppNavigation();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const isCompact = width < 520;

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
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const creatingConvAbortRef = useRef<AbortController | null>(null);
  const viewEpochRef = useRef(0);
  const isMountedRef = useRef(true);
  const composerInputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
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

  useEffect(() => {
    return subscribeAiProfilesChanged(() => {
      void getActiveAiProfile().then((next) => {
        if (isMountedRef.current) setProfile(next);
      });
    });
  }, []);

  const sending =
    (activeConversationId === null && creatingInitialConv) ||
    (activeConversationId !== null && pendingConvIds.includes(activeConversationId));

  useEffect(() => {
    if (!visible || messages.length === 0) return;
    const timer = setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 40);
    return () => clearTimeout(timer);
  }, [visible, messages.length, sending]);

  const selectConversation = useCallback(
    async (id: string) => {
      viewEpochRef.current += 1;
      setActiveConvId(id);
      setError(null);
      if (!isWide) setHistoryOpen(false);
      const loaded = await getConversationMessages(id);
      if (isMountedRef.current && activeConversationIdRef.current === id) {
        setMessages(loaded);
      }
    },
    [isWide, setActiveConvId],
  );

  const handleNewConversation = async () => {
    const myEpoch = ++viewEpochRef.current;
    setError(null);
    if (!isWide) setHistoryOpen(false);
    const conv = await createConversation('New chat');
    if (!isMountedRef.current) return;
    setConversations((prev) => [conv, ...prev]);
    if (viewEpochRef.current === myEpoch) {
      setActiveConvId(conv.id);
      setMessages([]);
    }
    composerInputRef.current?.focus();
  };

  const handleDeleteConversation = useCallback(
    async (id: string) => {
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
    },
    [setActiveConvId],
  );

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
    const updated = await updateCardInConversationMessage(messageId, cardId, updater);
    if (!updated) return;
    if (!isMountedRef.current || activeConversationIdRef.current !== updated.conversationId) {
      return;
    }
    messagesRef.current = messagesRef.current.map((m) =>
      m.id === messageId ? { ...m, cards_json: updated.serialized } : m,
    );
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, cards_json: updated.serialized } : m)),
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

  /**
   * Starter suggestions ONLY prefill the composer and focus it.
   * Never auto-submit or trigger a network request.
   */
  const handleSelectStarter = (prompt: string) => {
    setError(null);
    setDraft(prompt);
    composerInputRef.current?.focus();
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
    setHistoryOpen(false);
    setActiveSection(section);
  };

  const handleOpenProviderSettings = () => {
    setHistoryOpen(false);
    onOpenSettings();
  };

  const handleCopyMessage = useCallback(async (messageId: string, content: string) => {
    try {
      if (
        Platform.OS === 'web' &&
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        await navigator.clipboard.writeText(content);
      }
      if (!isMountedRef.current) return;
      setCopiedMessageId(messageId);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) setCopiedMessageId(null);
      }, 1500);
    } catch {
      // Ignore clipboard permission failures gracefully
    }
  }, []);

  const handleComposerKeyPress = (e: NativeSyntheticEvent<TextInputKeyPressEventData>) => {
    if (Platform.OS !== 'web') return;
    const nativeEvt = e.nativeEvent as TextInputKeyPressEventData & { shiftKey?: boolean };
    if (nativeEvt.key === 'Enter' && !nativeEvt.shiftKey) {
      e.preventDefault();
      if (draft.trim() && !sending) {
        void sendText(draft);
      }
    }
  };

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

  if (!visible) return null;

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null;
  const headerTitle =
    activeConversation && messages.length > 0 ? activeConversation.title : 'Assistant';

  const findPrecedingUserPrompt = (index: number): string | null => {
    for (let i = index - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user' && messages[i].content.trim()) {
        return messages[i].content;
      }
    }
    return null;
  };

  const renderConversationRows = () =>
    conversations.map((conv) => {
      const isSelected = conv.id === activeConversationId;
      return (
        <View
          key={conv.id}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            marginBottom: 4,
          }}
        >
          <Pressable
            onPress={() => void selectConversation(conv.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            style={({ pressed }) => ({
              flex: 1,
              minWidth: 0,
              minHeight: 44,
              justifyContent: 'center',
              borderRadius: 10,
              paddingHorizontal: 10,
              paddingVertical: 8,
              backgroundColor: isSelected
                ? tokens.surfaceElevated
                : pressed
                  ? tokens.surfaceHover
                  : 'transparent',
            })}
          >
            <Text
              variant="caption"
              numberOfLines={1}
              style={{
                color: isSelected ? tokens.text : tokens.textMuted,
                fontWeight: isSelected ? '700' : '500',
              }}
            >
              {conv.title}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleDeleteConversation(conv.id)}
            accessibilityRole="button"
            accessibilityLabel={`Delete conversation ${conv.title}`}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 9,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <MaterialIcons name="delete-outline" size={18} color={tokens.textMuted} />
          </Pressable>
        </View>
      );
    });

  if (inline && !visible) return null;

  return (
    <View
      accessibilityLabel="Assistant"
      style={{
        flex: 1,
        minHeight: inline ? 0 : 420,
        flexDirection: isWide ? 'row' : 'column',
        backgroundColor: tokens.background,
      }}
    >
      {/* Wide-screen collapsible History sidebar */}
      {isWide && historyOpen ? (
        <View
          accessibilityLabel="Conversation history"
          style={{
            width: 260,
            borderRightWidth: 1,
            borderRightColor: tokens.border,
            backgroundColor: tokens.surface,
            padding: 12,
            gap: 10,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 4,
            }}
          >
            <Text variant="label" style={{ color: tokens.text, fontWeight: '800' }}>
              History
            </Text>
            <Pressable
              onPress={() => setHistoryOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close history"
              style={{
                width: 44,
                height: 44,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MaterialIcons name="chevron-left" size={20} color={tokens.textMuted} />
            </Pressable>
          </View>

          <Button
            label="New chat"
            icon="add"
            size="sm"
            fullWidth
            color={MODULE_TILES.assistant.onTileFill}
            onPress={() => void handleNewConversation()}
          />

          <ScrollView style={{ flex: 1 }}>
            {conversations.length === 0 ? (
              <Text variant="caption" tone="muted" style={{ paddingHorizontal: 6, paddingTop: 8 }}>
                No saved conversations yet.
              </Text>
            ) : (
              renderConversationRows()
            )}
          </ScrollView>

          {conversations.length > 0 ? (
            <View style={{ borderTopWidth: 1, borderTopColor: tokens.border, paddingTop: 8 }}>
              <Button
                label="Clear all"
                variant="ghost"
                size="sm"
                fullWidth
                onPress={() => void handleClearAll()}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Main full-page conversation column */}
      <View style={{ flex: 1, minWidth: 0, backgroundColor: tokens.background }}>
        {/* Simple ChatGPT-style top header */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingHorizontal: isCompact ? 12 : 20,
            paddingVertical: 10,
            borderBottomWidth: 1,
            borderBottomColor: tokens.border,
            backgroundColor: tokens.background,
          }}
        >
          <View
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}
          >
            <Pressable
              onPress={() => setHistoryOpen((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="History"
              accessibilityState={{ expanded: historyOpen }}
              style={({ pressed }) => ({
                minWidth: 44,
                height: 44,
                paddingHorizontal: isCompact ? 0 : 10,
                borderRadius: 10,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: historyOpen ? tokens.surfaceElevated : 'transparent',
                borderWidth: 1,
                borderColor: historyOpen ? tokens.border : 'transparent',
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <MaterialIcons
                name="history"
                size={19}
                color={historyOpen ? tokens.text : tokens.textMuted}
              />
              {!isCompact ? (
                <Text
                  variant="caption"
                  style={{
                    color: historyOpen ? tokens.text : tokens.textMuted,
                    fontWeight: '700',
                  }}
                >
                  History
                </Text>
              ) : null}
            </Pressable>

            <View
              style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <Text
                variant="label"
                numberOfLines={1}
                style={{ color: tokens.text, fontWeight: '800', flexShrink: 1 }}
              >
                {headerTitle}
              </Text>
              <Pressable
                onPress={handleOpenProviderSettings}
                accessibilityRole="button"
                accessibilityLabel={
                  profile
                    ? `Active AI provider: ${profile.name}, model ${profile.modelId}`
                    : 'No AI provider configured, off by default'
                }
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  minHeight: 44,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: tokens.surface,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  maxWidth: isCompact ? 140 : 260,
                }}
              >
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: profile ? MODULE_TILES.assistant.tile : tokens.textSubtle,
                  }}
                />
                <Text
                  variant="caption"
                  numberOfLines={1}
                  style={{ color: tokens.textMuted, fontSize: 11, fontWeight: '600' }}
                >
                  {profile ? `${profile.name} · ${profile.modelId}` : 'Off by default'}
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Pressable
              onPress={() => void handleNewConversation()}
              accessibilityRole="button"
              accessibilityLabel="New chat"
              style={({ pressed }) => ({
                minWidth: 44,
                height: 44,
                paddingHorizontal: isCompact ? 0 : 12,
                borderRadius: 10,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: tokens.surface,
                borderWidth: 1,
                borderColor: tokens.border,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <MaterialIcons name="add" size={18} color={tokens.text} />
              {!isCompact ? (
                <Text variant="caption" style={{ color: tokens.text, fontWeight: '700' }}>
                  New chat
                </Text>
              ) : null}
            </Pressable>

            <Pressable
              onPress={handleOpenProviderSettings}
              accessibilityRole="button"
              accessibilityLabel="Provider settings"
              style={({ pressed }) => ({
                minWidth: 44,
                height: 44,
                paddingHorizontal: width >= 680 ? 12 : 0,
                borderRadius: 10,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: tokens.surface,
                borderWidth: 1,
                borderColor: tokens.border,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <MaterialIcons name="tune" size={18} color={tokens.textMuted} />
              {width >= 680 ? (
                <Text variant="caption" style={{ color: tokens.text, fontWeight: '700' }}>
                  Provider settings
                </Text>
              ) : null}
            </Pressable>
          </View>
        </View>

        {/* Narrow/tablet collapsible History drawer */}
        {!isWide && historyOpen ? (
          <View
            accessibilityLabel="Conversation history"
            style={{
              borderBottomWidth: 1,
              borderBottomColor: tokens.border,
              backgroundColor: tokens.surface,
              paddingHorizontal: 14,
              paddingVertical: 10,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 6,
              }}
            >
              <Text variant="caption" style={{ color: tokens.text, fontWeight: '800' }}>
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
              <Text variant="caption" tone="muted" style={{ paddingVertical: 6 }}>
                No saved conversations yet.
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 190 }}>{renderConversationRows()}</ScrollView>
            )}
          </View>
        ) : null}

        {/* Conversation feed or centered empty state */}
        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          contentContainerStyle={{
            flexGrow: 1,
            width: '100%',
            maxWidth: CHAT_MAX_WIDTH,
            alignSelf: 'center',
            paddingHorizontal: isCompact ? 14 : 24,
            paddingTop: messages.length === 0 ? 28 : 20,
            paddingBottom: 24,
            justifyContent: messages.length === 0 ? 'center' : 'flex-start',
          }}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 20 }}>
              {/* Compact geometric sparkle mark */}
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: MODULE_TILES.assistant.tile,
                  marginBottom: 16,
                }}
              >
                <MaterialIcons name="auto-awesome" size={24} color={MODULE_TILES.assistant.ink} />
              </View>

              <Text
                variant="titleLg"
                style={{
                  color: tokens.text,
                  textAlign: 'center',
                  fontWeight: '800',
                }}
              >
                How can I help today?
              </Text>

              {!profile ? (
                <Text
                  variant="caption"
                  tone="muted"
                  style={{ marginTop: 8, textAlign: 'center', maxWidth: 420 }}
                >
                  No AI provider configured (off by default). Add a provider in Settings whenever
                  you want to chat.
                </Text>
              ) : null}

              {/* 6 starter suggestion chips — prefill composer ONLY, never auto-send */}
              <View
                style={{
                  marginTop: 24,
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: 10,
                  maxWidth: 620,
                }}
              >
                {STARTER_SUGGESTIONS.map((prompt) => (
                  <Pressable
                    key={prompt}
                    onPress={() => handleSelectStarter(prompt)}
                    accessibilityRole="button"
                    accessibilityLabel={`Prefill prompt: ${prompt}`}
                    style={({ pressed }) => ({
                      minHeight: 44,
                      justifyContent: 'center',
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: tokens.border,
                      backgroundColor: pressed ? tokens.surfaceElevated : tokens.surface,
                      paddingHorizontal: 16,
                      paddingVertical: 10,
                    })}
                  >
                    <Text
                      variant="caption"
                      style={{ color: tokens.text, fontWeight: '600', fontSize: 13 }}
                    >
                      {prompt}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <View style={{ gap: 18 }}>
              {messages.map((msg, idx) => {
                const cards = parseValidatedCardsJson(msg.cards_json);
                const isUser = msg.role === 'user';
                const isLastAssistant = !isUser && idx === messages.length - 1;
                const precedingPrompt = isLastAssistant ? findPrecedingUserPrompt(idx) : null;
                const isCopied = copiedMessageId === msg.id;

                if (isUser) {
                  return (
                    <View key={msg.id} style={{ alignItems: 'flex-end' }}>
                      <View
                        style={{
                          maxWidth: '82%',
                          borderRadius: 18,
                          borderBottomRightRadius: 6,
                          paddingHorizontal: 15,
                          paddingVertical: 10,
                          backgroundColor: MODULE_TILES.assistant.tile,
                        }}
                      >
                        <Text
                          variant="bodyMd"
                          style={{ color: MODULE_TILES.assistant.ink, lineHeight: 22 }}
                        >
                          {msg.content}
                        </Text>
                      </View>
                    </View>
                  );
                }

                return (
                  <View
                    key={msg.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    {!isCompact ? (
                      <View
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 9,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: MODULE_TILES.assistant.tile,
                          marginTop: 2,
                        }}
                      >
                        <MaterialIcons
                          name="auto-awesome"
                          size={15}
                          color={MODULE_TILES.assistant.ink}
                        />
                      </View>
                    ) : null}

                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View
                        style={{
                          borderRadius: 16,
                          paddingHorizontal: 14,
                          paddingVertical: 11,
                          backgroundColor: tokens.surface,
                          borderWidth: 1,
                          borderColor: tokens.border,
                        }}
                      >
                        <Text variant="bodyMd" style={{ color: tokens.text, lineHeight: 22 }}>
                          {msg.content}
                        </Text>
                      </View>

                      {cards.length > 0 ? (
                        <AssistantCardList
                          cards={cards}
                          callbacks={makeCallbacks(msg.id, msg.conversation_id)}
                        />
                      ) : null}

                      {/* Subtle message actions: Copy & Regenerate */}
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 6,
                          paddingLeft: 2,
                        }}
                      >
                        <Pressable
                          onPress={() => void handleCopyMessage(msg.id, msg.content)}
                          accessibilityRole="button"
                          accessibilityLabel={isCopied ? 'Copied message' : 'Copy message'}
                          hitSlop={6}
                          style={({ pressed }) => ({
                            flexDirection: 'row',
                            alignItems: 'center',
                            minHeight: 44,
                            gap: 4,
                            paddingHorizontal: 10,
                            paddingVertical: 8,
                            borderRadius: 8,
                            backgroundColor: pressed ? tokens.surfaceElevated : 'transparent',
                          })}
                        >
                          <MaterialIcons
                            name={isCopied ? 'check' : 'content-copy'}
                            size={14}
                            color={tokens.textMuted}
                          />
                          <Text variant="caption" style={{ color: tokens.textMuted, fontSize: 12 }}>
                            {isCopied ? 'Copied' : 'Copy'}
                          </Text>
                        </Pressable>

                        {isLastAssistant && precedingPrompt && !sending ? (
                          <Pressable
                            onPress={() => void sendText(precedingPrompt)}
                            accessibilityRole="button"
                            accessibilityLabel="Regenerate response"
                            hitSlop={6}
                            style={({ pressed }) => ({
                              flexDirection: 'row',
                              alignItems: 'center',
                              minHeight: 44,
                              gap: 4,
                              paddingHorizontal: 10,
                              paddingVertical: 8,
                              borderRadius: 8,
                              backgroundColor: pressed ? tokens.surfaceElevated : 'transparent',
                            })}
                          >
                            <MaterialIcons name="refresh" size={14} color={tokens.textMuted} />
                            <Text
                              variant="caption"
                              style={{ color: tokens.textMuted, fontSize: 12 }}
                            >
                              Regenerate
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  </View>
                );
              })}

              {sending ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    paddingVertical: 4,
                  }}
                >
                  <ActivityIndicator size="small" color={tokens.textMuted} />
                  <Text variant="caption" tone="muted">
                    Thinking...
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>

        {/* Bottom multiline composer */}
        <View
          style={{
            width: '100%',
            maxWidth: CHAT_MAX_WIDTH,
            alignSelf: 'center',
            paddingHorizontal: isCompact ? 14 : 24,
            paddingTop: 6,
            paddingBottom: isCompact ? 10 : 18,
          }}
        >
          <ValidationError message={error} />

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              gap: 8,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: tokens.border,
              backgroundColor: tokens.surface,
              paddingLeft: 14,
              paddingRight: 8,
              paddingVertical: 8,
            }}
          >
            <TextInput
              ref={composerInputRef}
              multiline
              value={draft}
              onChangeText={setDraft}
              onKeyPress={handleComposerKeyPress}
              accessibilityLabel="Message assistant"
              placeholder={
                profile
                  ? 'Message Assistant...'
                  : 'Message Assistant (configure provider in Settings)...'
              }
              placeholderTextColor={tokens.textSubtle}
              editable={!sending}
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 38,
                maxHeight: 140,
                color: tokens.text,
                fontSize: 15,
                lineHeight: 22,
                paddingVertical: 6,
              }}
            />

            {sending ? (
              <Pressable
                onPress={handleCancelRequest}
                accessibilityRole="button"
                accessibilityLabel="Stop response"
                style={({ pressed }) => ({
                  height: 44,
                  minWidth: 44,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  backgroundColor: tokens.dangerSolid,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <MaterialIcons name="stop" size={18} color={tokens.onSolid} />
                <Text variant="caption" style={{ color: tokens.onSolid, fontWeight: '800' }}>
                  Stop
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => void sendText(draft)}
                disabled={!draft.trim()}
                accessibilityRole="button"
                accessibilityLabel="Send"
                accessibilityState={{ disabled: !draft.trim() }}
                style={({ pressed }) => ({
                  height: 44,
                  minWidth: 44,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  backgroundColor: draft.trim()
                    ? MODULE_TILES.assistant.tile
                    : tokens.surfaceSunken,
                  opacity: pressed && draft.trim() ? 0.85 : 1,
                })}
              >
                <MaterialIcons
                  name="arrow-upward"
                  size={18}
                  color={draft.trim() ? MODULE_TILES.assistant.ink : tokens.textSubtle}
                />
                {!isCompact ? (
                  <Text
                    variant="caption"
                    style={{
                      color: draft.trim() ? MODULE_TILES.assistant.ink : tokens.textSubtle,
                      fontWeight: '800',
                    }}
                  >
                    Send
                  </Text>
                ) : null}
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}
