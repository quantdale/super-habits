import '@/global.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { exportPortableBackup } from '@/core/portable/portableExport';
import { savePortableFileNative, savePortableFileOnWeb } from '@/core/portable/portableFileIo';
import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
  useFonts,
} from '@expo-google-fonts/nunito';
import { AppProviders } from '@/core/providers/AppProviders';
import { useAppBootstrapState } from '@/core/providers/appBootstrapContext';
import { NavigationProvider } from '@/core/providers/NavigationProvider';
import { ActiveSessionProvider } from '@/core/providers/ActiveSessionProvider';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { useAppTheme } from '@/core/providers/themeContext';
import { BootSplash } from '@/core/ui/BootSplash';
import { InAppNoticeBanner } from '@/core/ui/InAppNoticeBanner';
import { UpdateAvailableBanner } from '@/core/ui/UpdateAvailableBanner';
import { ConnectivityIndicator } from '@/core/ui/ConnectivityIndicator';
import { GamificationProvider } from '@/features/gamification/GamificationProvider';
import * as Notifications from '@/lib/expoNotifications';
import {
  dispatchNotificationResponse,
  getNotificationResponseFingerprint,
} from '@/core/notifications/notificationResponseDispatcher';
import { setNotificationResponseHandler } from '@/core/notifications/notificationResponseBridge';
import { createNotificationResponseQueue } from '@/core/notifications/notificationResponseQueue';
import {
  completeHabitReminderAction,
  snoozeHabitReminderAction,
} from '@/features/habits/habitReminderActions';
import {
  completeTodoReminderAction,
  snoozeTodoReminderAction,
} from '@/core/notifications/todoReminderActions';
import { TodoReminderHost } from '@/core/notifications/TodoReminderHost';
import { useInAppNotices } from '@/core/providers/inAppNoticeContext';

/**
 * Route-level error boundary so a render-time exception shows recovery UI
 * instead of a blank screen. Deliberately styled with plain literals and no
 * theme hook: ThemeProvider itself may be what crashed.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const handleEmergencyExport = async () => {
    if (exporting) return;
    setExporting(true);
    setExportStatus(null);
    try {
      const result = await exportPortableBackup();
      if (!result.ok) {
        setExportStatus(result.error);
        return;
      }
      if (Platform.OS === 'web') {
        savePortableFileOnWeb(result.fileName, result.json);
        setExportStatus(`Exported ${result.fileName}`);
      } else {
        await savePortableFileNative(result.fileName, result.json);
        setExportStatus(`Exported ${result.fileName}`);
      }
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleReload = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    void retry();
  };

  return (
    <View
      accessibilityRole="alert"
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#20231F',
        padding: 32,
      }}
    >
      <Text style={{ fontSize: 18, fontWeight: '700', color: '#F4F3E8', textAlign: 'center' }}>
        Something went wrong
      </Text>
      <Text
        style={{ marginTop: 8, fontSize: 14, color: '#A8B0A1', textAlign: 'center' }}
        numberOfLines={4}
      >
        {error.message}
      </Text>
      <View
        style={{
          marginTop: 20,
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 10,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={() => void retry()}
          style={{
            borderRadius: 12,
            backgroundColor: '#D1ED9A',
            paddingHorizontal: 20,
            paddingVertical: 12,
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#20281B' }}>Try again</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Export my data"
          disabled={exporting}
          onPress={() => void handleEmergencyExport()}
          style={{
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: '#526044',
            backgroundColor: '#292E27',
            paddingHorizontal: 20,
            paddingVertical: 12,
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: '600', color: '#F4F3E8' }}>
            {exporting ? 'Exporting…' : 'Export my data'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reload"
          onPress={handleReload}
          style={{
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: '#40483D',
            paddingHorizontal: 20,
            paddingVertical: 12,
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: '600', color: '#F4F3E8' }}>Reload</Text>
        </Pressable>
      </View>
      {exportStatus ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{ marginTop: 12, fontSize: 13, color: '#A8B0A1', textAlign: 'center' }}
        >
          {exportStatus}
        </Text>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      <GamificationProvider>
        <NavigationProvider>
          <ActiveSessionProvider>
            <ThemedRoot />
          </ActiveSessionProvider>
        </NavigationProvider>
      </GamificationProvider>
    </AppProviders>
  );
}

function ThemedRoot() {
  const { tokens } = useAppTheme();
  // The display family must be ready before the first screen paints: on native
  // an unloaded custom family renders text invisibly rather than falling back.
  const [fontsLoaded, fontError] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });
  const showBootSplash = !fontsLoaded && !fontError;

  return (
    <>
      {Platform.OS === 'web' ? (
        <Head>
          <title>Super Habits</title>
          <meta
            name="description"
            content="A joyful, tactile daily companion for habits, tasks, focus, workouts, and nutrition."
          />
          <link rel="manifest" href="/manifest.json" />
          <meta name="theme-color" content="#F5F0E6" />
        </Head>
      ) : null}
      <StatusBar style={tokens.statusBarStyle} />
      <Stack screenOptions={{ headerShown: false }} />
      <InAppNoticeBanner />
      <UpdateAvailableBanner />
      <ConnectivityIndicator />
      <NotificationResponseHost />
      <TodoReminderHost />
      {showBootSplash ? (
        <View style={[StyleSheet.absoluteFill, { zIndex: 100 }]} pointerEvents="auto">
          <BootSplash />
        </View>
      ) : null}
    </>
  );
}

/**
 * Single app-level response entrypoint for BOTH reminder kinds. Every
 * classified response runs inside one serialized queue; unknown responses are
 * fingerprint-recorded and cleared without action.
 */
function NotificationResponseHost() {
  const { authBootstrapReady } = useAppBootstrapState();
  const { openHabit, setActiveSection, closeSettings } = useAppNavigation();
  const { showNotice } = useInAppNotices();
  const responseQueue = useRef(createNotificationResponseQueue());

  const handleResponse = useCallback(
    (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const fingerprint = getNotificationResponseFingerprint(response);
      const task = responseQueue.current.enqueue(fingerprint, async () => {
        await dispatchNotificationResponse(response, {
          openHabit,
          markComplete: async (input) => {
            const result = await completeHabitReminderAction(input);
            for (const notice of result.linkedActions.notices) showNotice(notice);
            openHabit(input.habitId);
          },
          snooze: async (input) => {
            const result = await snoozeHabitReminderAction(input);
            if (result.status === 'failed') {
              throw result.error instanceof Error
                ? result.error
                : new Error('Habit reminder snooze scheduling failed.');
            }
            openHabit(input.habitId);
          },
          openTodo: () => setActiveSection('todos'),
          markDone: async (input) => {
            const result = await completeTodoReminderAction(input);
            for (const notice of result.linkedActions.notices) showNotice(notice);
            setActiveSection('todos');
          },
          snoozeTodo: async (input) => {
            const result = await snoozeTodoReminderAction(input);
            if (result.status === 'failed') {
              throw result.error instanceof Error
                ? result.error
                : new Error('Todo reminder snooze scheduling failed.');
            }
            setActiveSection('todos');
          },
          openWorkout: () => {
            closeSettings();
            setActiveSection('workout');
          },
        });
        try {
          Notifications.clearLastNotificationResponse();
        } catch {
          // The response may already have been cleared by the native runtime.
        }
      });
      void task.catch((error: unknown) => {
        // A failed dispatch must NOT record the replay key or clear the native
        // response: both are what allow the next delivery or cold start to
        // retry the action. The durable business idempotency key (the action's
        // own occurrence key) still prevents a double-apply when the retry
        // succeeds.
        console.error('[notifications] response dispatch failed; leaving it retryable', error);
      });
    },
    [openHabit, setActiveSection, showNotice, closeSettings],
  );

  useEffect(() => {
    if (!authBootstrapReady || Platform.OS === 'web') return undefined;
    setNotificationResponseHandler(handleResponse);
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      handleResponse(response);
    });
    try {
      handleResponse(Notifications.getLastNotificationResponse());
    } catch (error) {
      console.warn('[notifications] last response unavailable', error);
    }
    return () => {
      subscription.remove();
      setNotificationResponseHandler(null);
    };
  }, [authBootstrapReady, handleResponse]);

  return null;
}
