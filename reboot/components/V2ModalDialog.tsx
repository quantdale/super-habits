import React, { useEffect, useRef, type ReactNode } from 'react';
import {
  Modal as RNModal,
  ScrollView,
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { dialogA11yProps } from '@/core/ui/dialogA11y';

export type V2ModalDialogProps = {
  visible: boolean;
  onClose: () => void;
  /** Accessible dialog title announced by screen readers (`aria-label` on web). */
  title: string;
  /** Optional override for the accessible name when more specific than `title`. */
  accessibilityLabel?: string;
  transparent?: boolean;
  animationType?: 'none' | 'slide' | 'fade';
  presentationStyle?: 'fullScreen' | 'pageSheet' | 'formSheet' | 'overFullScreen';
  /** Optional `nativeID` (DOM `id` on web) placed on the dialog root view. */
  contentNativeID?: string;
  /** Optional override style for the backdrop/root wrapper inside the modal. */
  backdropStyle?: StyleProp<ViewStyle>;
  /** Prefer focusing the first text input on web open (after opener capture). */
  focusFirstInput?: boolean;
  /** A single scroll owner for sheets without their own inner scroll region. */
  scroll?: boolean;
  children: ReactNode;
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getTopmostDialog(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'));
  return dialogs.length > 0 ? dialogs[dialogs.length - 1] : null;
}

function getFocusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false;
    // Exclude react-native-web's invisible ModalFocusTrap FocusBracket sentinels.
    if (el.getAttribute('role') === 'none') return false;
    if (el.closest('[aria-hidden="true"], [inert]')) return false;
    if (typeof window !== 'undefined') {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
    }
    return el.getClientRects().length > 0;
  });
}

/**
 * Reusable accessible modal dialog wrapper for V2 Living Sanctuary modals.
 *
 * Names react-native-web's own `[role="dialog"][aria-modal="true"]` portal
 * container via `dialogA11yProps` (avoiding nested duplicate `role="dialog"`
 * elements), moves focus inside on open, traps Tab / Shift+Tab within the
 * topmost dialog on web, closes on Escape, and restores trigger focus on close.
 */
export function V2ModalDialog({
  visible,
  onClose,
  title,
  accessibilityLabel,
  transparent = true,
  animationType = 'fade',
  presentationStyle,
  contentNativeID,
  backdropStyle,
  focusFirstInput = false,
  scroll = false,
  children,
}: V2ModalDialogProps) {
  const containerRef = useRef<View>(null);
  const { reduceMotion } = useRebootFX();
  const focusFirstInputRef = useRef(focusFirstInput);

  useEffect(() => {
    focusFirstInputRef.current = focusFirstInput;
  }, [focusFirstInput]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || typeof document === 'undefined') return undefined;

    const previouslyFocused = document.activeElement as HTMLElement | null;

    const resolveDialogRoot = (): HTMLElement | null => {
      const node = containerRef.current as unknown as HTMLElement | null;
      if (!node) return null;
      return node.closest<HTMLElement>('[role="dialog"]') ?? node;
    };

    const isTopmost = (dialog: HTMLElement): boolean => {
      const topmost = getTopmostDialog();
      return topmost === null || topmost === dialog;
    };

    const focusFrame = requestAnimationFrame(() => {
      const dialog = resolveDialogRoot();
      if (!dialog || !isTopmost(dialog)) return;
      const focusable = getFocusableElements(dialog);
      if (focusFirstInputRef.current) {
        const firstInput = focusable.find(
          (el) => el.tagName === 'INPUT' || el.tagName === 'TEXTAREA',
        );
        if (firstInput) {
          firstInput.focus();
          return;
        }
      }
      if (dialog.contains(document.activeElement)) return;
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        if (!dialog.hasAttribute('tabindex')) {
          dialog.setAttribute('tabindex', '-1');
        }
        dialog.focus();
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      const dialog = resolveDialogRoot();
      if (!dialog || !isTopmost(dialog)) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        // RN Web invokes onRequestClose on keyup. Closing on both events
        // would also dismiss the parent of a nested dialog.
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = getFocusableElements(dialog);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (!active || !dialog.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', handleKeyDown, true);

      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        requestAnimationFrame(() => {
          const top = getTopmostDialog();
          const canRestore = top === null || top.contains(previouslyFocused);
          if (canRestore && document.contains(previouslyFocused)) {
            previouslyFocused.focus();
          }
        });
      }
    };
  }, [visible]);

  const dialogName = dialogA11yProps({ accessibilityLabel, title });

  return (
    <RNModal
      visible={visible}
      transparent={transparent}
      animationType={Platform.OS === 'web' || reduceMotion ? 'none' : animationType}
      presentationStyle={presentationStyle}
      onRequestClose={onClose}
      {...dialogName}
    >
      <SafeAreaView
        ref={containerRef}
        nativeID={contentNativeID}
        accessibilityViewIsModal
        edges={transparent ? undefined : Platform.OS === 'android' ? ['top', 'left', 'right'] : []}
        style={[transparent ? styles.backdrop : styles.fullScreen, backdropStyle]}
      >
        {scroll ? (
          <ScrollView
            style={{ width: '100%' }}
            contentContainerStyle={styles.sheetContent}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            {children}
          </ScrollView>
        ) : (
          children
        )}
      </SafeAreaView>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 13, 21, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  sheetContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8,
  },
  fullScreen: {
    flex: 1,
  },
});
