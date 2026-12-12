import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SupportingHeaderActions } from '@/core/shell/SupportingHeaderActions';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  className?: string;
  eyebrow?: string;
  /** Suppresses the automatic mobile supporting-page shortcuts when a page renders its own. */
  hideSupportingActions?: boolean;
};

/**
 * Compact Momentum Mosaic screen header. On narrow/tablet viewports (`<1024px`),
 * automatically exposes Assistant, Momentum, and Settings shortcuts unless opted out,
 * ensuring supporting destinations are reachable from every module without returning
 * to Today (Amendment #5).
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  className,
  eyebrow,
  hideSupportingActions = false,
}: PageHeaderProps) {
  const { tokens } = useAppTheme();

  return (
    <View
      className={['flex-row flex-wrap items-start justify-between gap-3', className]
        .filter(Boolean)
        .join(' ')}
    >
      <View className="min-w-0 flex-1">
        {eyebrow ? (
          <Text
            variant="caption"
            tone="muted"
            style={{ letterSpacing: 1.0, marginBottom: 2, textTransform: 'uppercase' }}
          >
            {eyebrow}
          </Text>
        ) : null}
        <Text variant="titleLg" style={{ color: tokens.text }}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View className="shrink-0 flex-row flex-wrap items-center justify-end gap-2">
        {!hideSupportingActions ? <SupportingHeaderActions /> : null}
        {actions}
      </View>
    </View>
  );
}
