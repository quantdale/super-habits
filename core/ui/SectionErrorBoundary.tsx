import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text } from '@/core/ui/Text';
import { exportPortableBackup } from '@/core/portable/portableExport';
import { savePortableFileNative, savePortableFileOnWeb } from '@/core/portable/portableFileIo';
import { size, spacing } from '@/core/theme/designTokens';
import {
  SECTION_CRASH_BODY_TEXT,
  describeSectionCrash,
  normalizeSectionError,
  sectionBoundaryCaptureState,
  sectionBoundaryDismissState,
  sectionBoundaryRetryState,
} from '@/core/ui/sectionErrorBoundary.model';

/**
 * Section-level crash isolation for the single-page shell (`app/index.tsx`).
 *
 * The route-level `ErrorBoundary` in `app/_layout.tsx` is the app's ONLY recovery
 * surface, and every section screen stays mounted inside that one route
 * (`SECTION_SCREENS`), while Settings / Weekly Review / Plan / Achievements are
 * overlays in the same tree. One render-time throw anywhere — a bad stored row
 * reaching `CaloriesScreen`, a screen reading a browser API a hardened
 * environment removed — therefore replaced the WHOLE app with "Something went
 * wrong", and the user could not reach another destination or Settings (the
 * portable-backup path) to get their data out.
 *
 * This boundary scopes the blast radius to the subtree it wraps: the failing
 * surface swaps to an in-place recovery card, the tab rail / other sections /
 * every overlay keep working, and `retry` remounts only that subtree.
 *
 * Design constraints:
 *  - The fallback uses plain literal styling and NO theme hook: the theme or
 *    navigation provider may be exactly what threw, so the card must render
 *    inside a tree whose providers already failed — the same posture as the
 *    root `ErrorBoundary` (`app/_layout.tsx`). It imports only `Text`,
 *    `Pressable` and `View`, which are provider-free primitives.
 *  - Never swallow: a captured error is `console.error`'d exactly once, with
 *    its component stack, in `componentDidCatch`.
 *  - Decision logic lives in `sectionErrorBoundary.model.ts` (unit-testable, no
 *    React); this file is the React shell around it. The split also satisfies
 *    `react-refresh/only-export-components`.
 */

export type SectionErrorBoundaryProps = {
  /** The subtree whose crash must stay local (one section, or one overlay). */
  children: ReactNode;
  /**
   * The surface name shown in the recovery heading ("Calories could not be
   * shown"). Omitted → the neutral "This screen could not be shown".
   */
  label?: string;
  /**
   * Overlay callers pass their close handler: a crashed overlay must be
   * dismissible in place (Settings owns the only data-export path, so it may
   * not be left as an undismissable recovery card). A section has no "close"
   * and still retries.
   */
  onDismiss?: () => void;
  /** Label of the dismiss control; defaults to "Close". */
  dismissLabel?: string;
  /**
   * Escape hatch to Settings. Settings owns the only portable-backup export
   * path, and the control that opens it normally lives INSIDE the section's own
   * header — so when that section is the one that crashed, the user would have
   * no way to reach it. Passing the shell's `openSettings` puts the escape hatch
   * on the card itself, which is what turns a contained crash into a recoverable
   * one rather than a data lock-out.
   */
  onOpenSettings?: () => void;
  /** Escape hatch for callers with a section-specific recovery action. */
  onRetry?: () => void;
};

type SectionErrorBoundaryState = {
  error: Error | null;
  /** Remount key bumped by every retry, so the crashed tree is discarded. */
  attempt: number;
  exporting: boolean;
  exportStatus: string | null;
};

export class SectionErrorBoundary extends Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  state: SectionErrorBoundaryState = {
    error: null,
    attempt: 0,
    exporting: false,
    exportStatus: null,
  };

  static getDerivedStateFromError(error: unknown): { error: Error } {
    // Capture only; logging happens once in componentDidCatch (which also
    // receives the component stack naming the surface that threw).
    return sectionBoundaryCaptureState(error);
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error(
      `[SectionErrorBoundary] ${this.props.label ?? 'surface'} failed to render`,
      normalizeSectionError(error),
      info.componentStack?.trim() ?? '',
    );
  }

  private readonly retry = (): void => {
    this.setState((prev) => sectionBoundaryRetryState(prev.attempt));
    this.props.onRetry?.();
  };

  private readonly dismiss = (): void => {
    // Contained while closing: the shell must not keep a dead overlay's card.
    this.setState((prev) => sectionBoundaryDismissState(prev.attempt));
    this.props.onDismiss?.();
  };

  private readonly exportData = (): void => {
    if (this.state.exporting) return;
    this.setState({ exporting: true, exportStatus: null });
    void exportPortableBackup()
      .then((result) => {
        if (!result.ok) {
          this.setState({ exporting: false, exportStatus: result.error });
          return;
        }
        if (Platform.OS === 'web') {
          savePortableFileOnWeb(result.fileName, result.json);
          this.setState({ exporting: false, exportStatus: `Exported ${result.fileName}` });
          return;
        }
        return savePortableFileNative(result.fileName, result.json).then(() => {
          this.setState({ exporting: false, exportStatus: `Exported ${result.fileName}` });
        });
      })
      .catch((err: unknown) => {
        this.setState({
          exporting: false,
          exportStatus: err instanceof Error ? err.message : 'Export failed.',
        });
      });
  };

  private readonly reloadApp = (): void => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    this.retry();
  };

  render(): ReactNode {
    const { error, attempt } = this.state;
    if (!error) {
      // A retry bumps `attempt`, giving the subtree a NEW element identity so
      // React discards the crashed component tree instead of reconciling it.
      return <Fragment key={attempt}>{this.props.children}</Fragment>;
    }
    return this.renderFallback(error);
  }

  private renderFallback(error: Error): ReactNode {
    const { label, onDismiss, dismissLabel, onOpenSettings } = this.props;
    return (
      <View
        accessibilityRole="alert"
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f8f7ff',
          padding: 32,
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: '600', color: '#0f172a', textAlign: 'center' }}>
          {describeSectionCrash(label)}
        </Text>
        <Text
          style={{ marginTop: 8, fontSize: 14, color: '#64748b', textAlign: 'center' }}
          numberOfLines={4}
        >
          {error.message}
        </Text>
        <Text
          style={{ marginTop: 8, fontSize: 13, color: '#64748b', textAlign: 'center' }}
          numberOfLines={3}
        >
          {SECTION_CRASH_BODY_TEXT}
        </Text>
        <View style={{ marginTop: 20, flexDirection: 'row', gap: spacing.sm }}>
          {onDismiss ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={dismissLabel ?? 'Close'}
              onPress={this.dismiss}
              style={{
                borderRadius: 12,
                borderWidth: 1.5,
                borderColor: '#0f172a',
                paddingHorizontal: 20,
                paddingVertical: 10,
                minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : size.touchTargetMin,
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#0f172a' }}>
                {dismissLabel ?? 'Close'}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try again"
            onPress={this.retry}
            style={{
              borderRadius: 12,
              backgroundColor: '#0f172a',
              paddingHorizontal: 24,
              paddingVertical: 12,
              minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : size.touchTargetMin,
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#ffffff' }}>Try again</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Export my data"
            disabled={this.state.exporting}
            onPress={this.exportData}
            style={{
              borderRadius: 12,
              borderWidth: 1.5,
              borderColor: '#0f172a',
              paddingHorizontal: 16,
              paddingVertical: 10,
              minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : size.touchTargetMin,
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#0f172a' }}>
              {this.state.exporting ? 'Exporting…' : 'Export my data'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reload"
            onPress={this.reloadApp}
            style={{
              borderRadius: 12,
              borderWidth: 1.5,
              borderColor: '#64748b',
              paddingHorizontal: 16,
              paddingVertical: 10,
              minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : size.touchTargetMin,
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#0f172a' }}>Reload</Text>
          </Pressable>
        </View>
        {this.state.exportStatus ? (
          <Text
            accessibilityLiveRegion="polite"
            style={{ marginTop: 10, fontSize: 13, color: '#334155', textAlign: 'center' }}
          >
            {this.state.exportStatus}
          </Text>
        ) : null}
        {onOpenSettings ? (
          // The escape hatch out of the crashed section: Settings is where a user
          // exports a portable backup, and its usual control is inside this
          // section's (now replaced) header.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Settings"
            onPress={onOpenSettings}
            style={{
              marginTop: 12,
              paddingHorizontal: 12,
              paddingVertical: 8,
              minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : size.touchTargetMin,
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: '600',
                color: '#0f172a',
                textAlign: 'center',
                textDecorationLine: 'underline',
              }}
            >
              Open Settings
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }
}
