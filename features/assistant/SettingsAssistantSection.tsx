import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { BooleanSwitch as Switch } from '@/core/ui/BooleanSwitch';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { Text } from '@/core/ui/Text';
import { ValidationError } from '@/core/ui/ValidationError';
import {
  SettingsGroup,
  SettingsRow,
  SettingsSectionHeading,
} from '@/features/settings/SettingsSharedUi';
import {
  BROWSER_CREDENTIAL_DISCLOSURE,
  clearApiKey,
  deleteAiProfile,
  emitAiProfilesChanged,
  getApiKey,
  getMaskedKeyStatus,
  loadAiProfilesStore,
  setActiveAiProfile,
  upsertAiProfile,
  type AiProfilesStore,
  type AiProviderProfile,
} from './aiProfiles';
import { fetchAvailableModels, testProviderConnection } from './aiTransport';

const ASSISTANT_ACCENT = '#6366f1';

export function SettingsAssistantSection({ onOpenAssistant }: { onOpenAssistant?: () => void }) {
  const { tokens } = useAppTheme();
  const [store, setStore] = useState<AiProfilesStore>({ activeProfileId: null, profiles: [] });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('https://api.openai.com/v1');
  const [modelId, setModelId] = useState('gpt-4o-mini');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [rememberKey, setRememberKey] = useState(false);
  const [supportsTools, setSupportsTools] = useState(true);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const next = await loadAiProfilesStore();
    setStore(next);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => reload());
  }, [reload]);

  const startNewProfile = () => {
    setEditingId(null);
    setName('');
    setBaseUrl('https://api.openai.com/v1');
    setModelId('gpt-4o-mini');
    setApiKeyInput('');
    setRememberKey(false);
    setSupportsTools(true);
    setFetchedModels([]);
    setError(null);
    setStatusMessage(null);
    setShowForm(true);
  };

  const startEditProfile = (profile: AiProviderProfile) => {
    setEditingId(profile.id);
    setName(profile.name);
    setBaseUrl(profile.baseUrl);
    setModelId(profile.modelId);
    setApiKeyInput('');
    setRememberKey(profile.rememberKeyOnBrowser);
    setSupportsTools(profile.supportsTools);
    setFetchedModels([]);
    setError(null);
    setStatusMessage(null);
    setShowForm(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await upsertAiProfile({
        id: editingId ?? undefined,
        name,
        baseUrl,
        modelId,
        apiKey: apiKeyInput.trim() || undefined,
        rememberKeyOnBrowser: rememberKey,
        supportsTools,
        setActive: true,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setStore(res.store);
      emitAiProfilesChanged();
      setApiKeyInput('');
      setShowForm(false);
      setStatusMessage(`Saved "${res.profile.name}" (${getMaskedKeyStatus(res.profile.id)}).`);
    } finally {
      setSaving(false);
    }
  };

  const handleFetchModels = async () => {
    setFetchingModels(true);
    setError(null);
    setStatusMessage(null);
    try {
      const keyToUse = apiKeyInput.trim() || (editingId ? (getApiKey(editingId) ?? '') : '');
      const res = await fetchAvailableModels({ baseUrl }, keyToUse);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setFetchedModels(res.models.slice(0, 12));
      if (res.models.length > 0 && !modelId.trim()) {
        setModelId(res.models[0]);
      }
      setStatusMessage(`Loaded ${res.models.length} models from provider.`);
    } finally {
      setFetchingModels(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const keyToUse = apiKeyInput.trim() || (editingId ? (getApiKey(editingId) ?? '') : '');
      const res = await testProviderConnection({ baseUrl, modelId, supportsTools }, keyToUse);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setStatusMessage(
        `Connected in ${res.latencyMs}ms (${res.supportsTools ? 'tools enabled' : 'structured JSON fallback'}).`,
      );
    } finally {
      setTesting(false);
    }
  };

  const handleActivate = async (id: string | null) => {
    const next = await setActiveAiProfile(id);
    setStore(next);
    emitAiProfilesChanged();
  };

  const handleClearKey = (id: string) => {
    clearApiKey(id);
    emitAiProfilesChanged();
    setStatusMessage('API key cleared from browser storage.');
    void reload();
  };

  const handleDelete = async (id: string) => {
    const next = await deleteAiProfile(id);
    setStore(next);
    emitAiProfilesChanged();
    if (editingId === id) setShowForm(false);
    setStatusMessage('Profile removed.');
  };

  const activeProfile = store.profiles.find((p) => p.id === store.activeProfileId) ?? null;

  return (
    <ScreenSection>
      <SettingsSectionHeading
        eyebrow="Assistant (Optional)"
        title="Bring your own AI model"
        accentColor={ASSISTANT_ACCENT}
      />
      <SettingsGroup accentColor={ASSISTANT_ACCENT}>
        <SettingsRow
          first
          label="AI Assistant"
          value={
            activeProfile
              ? `Active: ${activeProfile.name} · ${activeProfile.modelId}`
              : 'Off by default (zero AI network requests)'
          }
          explanation="Connect any HTTPS OpenAI-compatible provider with your own API key. Core tracking works 100% offline without an assistant."
          statusLabel={activeProfile ? 'Configured' : 'Off'}
          accentColor={ASSISTANT_ACCENT}
        />

        <ValidationError message={error} />
        {statusMessage ? (
          <Text
            variant="caption"
            accessibilityRole="alert"
            className="mt-2 font-semibold"
            style={{ color: ASSISTANT_ACCENT }}
          >
            {statusMessage}
          </Text>
        ) : null}

        {store.profiles.length > 0 ? (
          <View className="mt-3 gap-2">
            {store.profiles.map((profile) => {
              const isActive = profile.id === store.activeProfileId;
              return (
                <View
                  key={profile.id}
                  className="rounded-xl border p-3"
                  style={{
                    borderColor: isActive ? ASSISTANT_ACCENT : tokens.border,
                    backgroundColor: tokens.surfaceElevated,
                  }}
                >
                  <Text variant="bodyMd" className="font-bold" style={{ color: tokens.text }}>
                    {profile.name}
                    {isActive ? ' (Active)' : ''}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {profile.modelId} · {getMaskedKeyStatus(profile.id)}
                  </Text>
                  <View className="mt-2 flex-row flex-wrap gap-2">
                    {!isActive ? (
                      <Button
                        label="Set active"
                        variant="ghost"
                        onPress={() => void handleActivate(profile.id)}
                      />
                    ) : (
                      <Button
                        label="Turn off"
                        variant="ghost"
                        onPress={() => void handleActivate(null)}
                      />
                    )}
                    <Button
                      label="Edit"
                      variant="ghost"
                      onPress={() => startEditProfile(profile)}
                    />
                    <Button
                      label="Clear key"
                      variant="ghost"
                      onPress={() => handleClearKey(profile.id)}
                    />
                    <Button
                      label="Remove"
                      variant="ghost"
                      onPress={() => void handleDelete(profile.id)}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        <View className="mt-3 flex-row flex-wrap gap-2">
          <Button
            label={showForm ? 'Hide profile form' : 'Add provider profile'}
            color={ASSISTANT_ACCENT}
            onPress={() => (showForm ? setShowForm(false) : startNewProfile())}
          />
          {activeProfile && onOpenAssistant ? (
            <Button label="Open Assistant" variant="ghost" onPress={onOpenAssistant} />
          ) : null}
        </View>

        {showForm ? (
          <View
            className="mt-4 gap-3 rounded-2xl border p-3"
            style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
          >
            <View>
              <Text variant="caption" className="font-semibold" style={{ color: tokens.text }}>
                Profile name
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                accessibilityLabel="AI profile name"
                placeholder="e.g. OpenAI Personal"
                placeholderTextColor={tokens.textSubtle}
                className="mt-1 rounded-xl border px-3 py-2.5 text-sm"
                style={{
                  minHeight: 44,
                  borderColor: tokens.border,
                  color: tokens.text,
                  backgroundColor: tokens.surfaceElevated,
                }}
              />
            </View>

            <View>
              <Text variant="caption" className="font-semibold" style={{ color: tokens.text }}>
                HTTPS Base URL
              </Text>
              <TextInput
                value={baseUrl}
                onChangeText={setBaseUrl}
                accessibilityLabel="AI provider base URL"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="https://api.openai.com/v1"
                placeholderTextColor={tokens.textSubtle}
                className="mt-1 rounded-xl border px-3 py-2.5 text-sm"
                style={{
                  minHeight: 44,
                  borderColor: tokens.border,
                  color: tokens.text,
                  backgroundColor: tokens.surfaceElevated,
                }}
              />
            </View>

            <View>
              <Text variant="caption" className="font-semibold" style={{ color: tokens.text }}>
                Model ID
              </Text>
              <TextInput
                value={modelId}
                onChangeText={setModelId}
                accessibilityLabel="AI model ID"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="gpt-4o-mini"
                placeholderTextColor={tokens.textSubtle}
                className="mt-1 rounded-xl border px-3 py-2.5 text-sm"
                style={{
                  minHeight: 44,
                  borderColor: tokens.border,
                  color: tokens.text,
                  backgroundColor: tokens.surfaceElevated,
                }}
              />
              {fetchedModels.length > 0 ? (
                <View className="mt-2 flex-row flex-wrap gap-1.5">
                  {fetchedModels.map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => setModelId(m)}
                      accessibilityRole="button"
                      className="rounded-full border px-2.5 py-1"
                      style={{
                        borderColor: modelId === m ? ASSISTANT_ACCENT : tokens.border,
                        backgroundColor: tokens.surfaceElevated,
                      }}
                    >
                      <Text variant="caption" style={{ color: tokens.text }}>
                        {m}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            <View>
              <Text variant="caption" className="font-semibold" style={{ color: tokens.text }}>
                API Key {editingId ? '(leave blank to keep existing key)' : ''}
              </Text>
              <TextInput
                value={apiKeyInput}
                onChangeText={setApiKeyInput}
                accessibilityLabel="AI provider API key"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="sk-..."
                placeholderTextColor={tokens.textSubtle}
                className="mt-1 rounded-xl border px-3 py-2.5 text-sm"
                style={{
                  minHeight: 44,
                  borderColor: tokens.border,
                  color: tokens.text,
                  backgroundColor: tokens.surfaceElevated,
                }}
              />
            </View>

            <View
              className="rounded-xl border p-3"
              style={{
                borderColor: tokens.warningBorder,
                backgroundColor: tokens.warningBackground,
              }}
            >
              <View className="flex-row items-center justify-between gap-3">
                <View className="min-w-0 flex-1">
                  <Text
                    variant="bodyMd"
                    className="font-semibold"
                    style={{ color: tokens.warningText }}
                  >
                    Remember API key on this browser
                  </Text>
                  <Text variant="caption" style={{ color: tokens.warningText }}>
                    Off by default (session-only in sessionStorage).
                  </Text>
                </View>
                <Switch
                  value={rememberKey}
                  onValueChange={setRememberKey}
                  accessibilityLabel="Remember API key on this browser"
                  trackColor={{ false: tokens.border, true: ASSISTANT_ACCENT }}
                />
              </View>
              <Text variant="caption" className="mt-2" style={{ color: tokens.warningText }}>
                {BROWSER_CREDENTIAL_DISCLOSURE}
              </Text>
            </View>

            <View className="flex-row flex-wrap gap-2">
              <Button
                label={fetchingModels ? 'Fetching...' : 'Fetch models'}
                variant="ghost"
                disabled={fetchingModels}
                onPress={() => void handleFetchModels()}
              />
              <Button
                label={testing ? 'Testing...' : 'Test connection'}
                variant="ghost"
                disabled={testing}
                onPress={() => void handleTestConnection()}
              />
              <Button
                label={saving ? 'Saving...' : 'Save profile'}
                color={ASSISTANT_ACCENT}
                disabled={saving}
                onPress={() => void handleSave()}
              />
            </View>
          </View>
        ) : null}
      </SettingsGroup>
    </ScreenSection>
  );
}
