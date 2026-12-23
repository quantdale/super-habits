import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal as RNModal,
  Pressable,
  ScrollView,
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TactileCard } from '@/reboot/components/TactileKit';
import { STUDIO_LAYOUT, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { dialogA11yProps } from '@/core/ui/dialogA11y';
import { useOpenKey } from '@/core/ui/useOpenKey';
import { useTextScale, useTightText } from '@/core/ui/useTextScale';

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
  /**
   * Pinned top of a framed dialog, usually a `V2DialogHeader` with any tabs below it. Passing it
   * makes the dialog draw its own card, in which only `children` scroll.
   */
  header?: ReactNode;
  /** Pinned actions of a framed dialog. They join the scroll when the window is too short. */
  footer?: ReactNode;
  /** Widest the framed card grows. */
  maxWidth?: number;
  /**
   * Where the framed card sits. `top` keeps the header still when tabs change the body's height.
   */
  align?: 'center' | 'top';
  /** Overrides the framed body's padding and gap. */
  bodyStyle?: StyleProp<ViewStyle>;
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
 * Where focus goes once every dialog is closed, kept while one dialog replaces another in the
 * same commit. React runs the closing dialog's cleanup before the opening dialog's effect.
 */
let handedOffOpener: HTMLElement | null = null;

/** How long focus return waits for a closed dialog to leave; a dialog that stays keeps focus. */
const RESTORE_FRAMES = 10;

/** Window height, in text-scaled units, below which pinned actions would crowd out the body. */
const PINNED_FOOTER_MIN_HEIGHT = 420;

/** Most of the window a pinned dialog header may take before it scrolls. */
const HEADER_MAX_SHARE = 0.45;

/** Title row of a framed dialog: optional art, a real heading and the Close button. */
export function V2DialogHeader({
  title,
  subtitle,
  leading,
  closeLabel,
  closeDisabled,
  onClose,
}: {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  closeLabel: string;
  closeDisabled?: boolean;
  onClose: () => void;
}) {
  const { palette } = useWorldTheme();
  const tight = useTightText();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {/* With enlarged text on a phone, the title needs the width more than the art does. */}
      {tight ? null : leading}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          accessibilityRole="header"
          style={[STUDIO_TYPE.section, { fontSize: 21, lineHeight: 26, color: palette.ink }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft }]}>{subtitle}</Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
        accessibilityState={{ disabled: !!closeDisabled }}
        disabled={closeDisabled}
        onPress={onClose}
        style={[styles.close, Platform.OS === 'web' ? { cursor: 'pointer' } : null]}
      >
        <Ionicons name="close" size={24} color={palette.inkSoft} />
      </Pressable>
    </View>
  );
}

/** Card with a pinned header and footer around the dialog's one scrolling region. */
function DialogFrame({
  header,
  footer,
  maxWidth = 480,
  align = 'center',
  bodyStyle,
  children,
}: Pick<
  V2ModalDialogProps,
  'header' | 'footer' | 'maxWidth' | 'align' | 'bodyStyle' | 'children'
>) {
  const { palette } = useWorldTheme();
  const { width, height } = useWindowDimensions();
  const textScale = useTextScale();
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);
  const inset = width < 480 ? 16 : 24;
  const pinFooter = height / textScale >= PINNED_FOOTER_MIN_HEIGHT;
  // Rules appear only while something is hidden behind them.
  const rule = content > viewport + 1 ? palette.border : 'transparent';
  const actions = footer ? (
    <View
      style={[
        { paddingHorizontal: inset, paddingTop: 12, paddingBottom: inset },
        pinFooter ? { borderTopWidth: 1, borderTopColor: rule } : null,
      ]}
    >
      {footer}
    </View>
  ) : null;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
      style={[
        styles.frameArea,
        align === 'top'
          ? { justifyContent: 'flex-start', paddingTop: width < 480 ? 0 : height * 0.06 }
          : null,
      ]}
    >
      <TactileCard variant="hero" style={[styles.frame, { maxWidth }]}>
        {/* A long title scrolls on its own rather than pushing the body and actions out. */}
        <ScrollView
          style={{
            flexGrow: 0,
            flexShrink: 0,
            maxHeight: height * HEADER_MAX_SHARE,
            borderBottomWidth: 1,
            borderBottomColor: rule,
          }}
          contentContainerStyle={{
            paddingLeft: inset,
            paddingRight: inset - 8,
            paddingTop: inset - 4,
            paddingBottom: 10,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {header}
        </ScrollView>
        <ScrollView
          style={styles.frameBody}
          onLayout={(event) => setViewport(event.nativeEvent.layout.height)}
          onContentSizeChange={(_, next) => setContent(next)}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              {
                paddingHorizontal: inset,
                paddingTop: 6,
                paddingBottom: actions ? 12 : inset,
                gap: 16,
              },
              bodyStyle,
            ]}
          >
            {children}
          </View>
          {pinFooter ? null : actions}
        </ScrollView>
        {pinFooter ? actions : null}
      </TactileCard>
    </KeyboardAvoidingView>
  );
}

/**
 * Reusable accessible modal dialog wrapper for V2 Living Sanctuary modals.
 *
 * Names react-native-web's own `[role="dialog"][aria-modal="true"]` portal
 * container via `dialogA11yProps` (avoiding nested duplicate `role="dialog"`
 * elements), moves focus inside on open, traps Tab / Shift+Tab within the
 * topmost dialog on web, closes on Escape, and restores trigger focus on close.
 * Pass `header` (and `footer`) for a framed card whose title, Close and actions stay on screen
 * while the body scrolls.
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
  header,
  footer,
  maxWidth,
  align,
  bodyStyle,
  children,
}: V2ModalDialogProps) {
  const openKey = useOpenKey(visible);
  const containerRef = useRef<View>(null);
  const { reduceMotion } = useRebootFX();
  const focusFirstInputRef = useRef(focusFirstInput);

  useEffect(() => {
    focusFirstInputRef.current = focusFirstInput;
  }, [focusFirstInput]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || typeof document === 'undefined') return undefined;

    const previouslyFocused = handedOffOpener ?? (document.activeElement as HTMLElement | null);
    handedOffOpener = null;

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
        handedOffOpener = previouslyFocused;
        let frames = 0;
        const restore = () => {
          if (handedOffOpener === previouslyFocused) handedOffOpener = null;
          const top = getTopmostDialog();
          // RN Web removes a closed dialog a few frames later and then moves focus itself.
          if (top !== null && !top.contains(previouslyFocused)) {
            frames += 1;
            if (frames < RESTORE_FRAMES) requestAnimationFrame(restore);
            return;
          }
          if (document.contains(previouslyFocused)) previouslyFocused.focus();
        };
        requestAnimationFrame(restore);
      }
    };
  }, [visible]);

  const dialogName = dialogA11yProps({ accessibilityLabel, title });

  return (
    <RNModal
      key={openKey}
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
        {header ? (
          <DialogFrame
            header={header}
            footer={footer}
            maxWidth={maxWidth}
            align={align}
            bodyStyle={bodyStyle}
          >
            {children}
          </DialogFrame>
        ) : scroll ? (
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
  frameArea: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: '100%',
    maxHeight: '100%',
    flexShrink: 1,
    overflow: 'hidden',
  },
  frameBody: {
    flexGrow: 0,
    flexShrink: 1,
  },
  close: {
    width: STUDIO_LAYOUT.target,
    height: STUDIO_LAYOUT.target,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
