import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Card } from '@/core/ui/Card';
import { Text } from '@/core/ui/Text';
import { SparkIllustration } from '@/core/ui/illustrations/SparkIllustration';
import { spacing } from '@/core/theme/designTokens';

export type EmptyStateCardProps = {
  accentColor: string;
  title: string;
  description?: string;
  /** Overrides the built-in art. */
  icon?: ReactNode;
  /** Replaces the default spark illustration entirely. */
  illustration?: ReactNode;
  /** Primary next action — an empty state should always offer one. */
  children?: ReactNode;
  className?: string;
};

/**
 * Momentum Mosaic empty state card: calm elevated art badge, clear headline,
 * concise description, and a single focused next action.
 */
export function EmptyStateCard({
  accentColor,
  title,
  description,
  icon,
  illustration,
  children,
  className,
}: EmptyStateCardProps) {
  const { tokens } = useAppTheme();

  return (
    <Card className={className}>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
        <View
          style={{
            width: illustration ? 112 : 84,
            height: illustration ? 112 : 84,
            borderRadius: 16,
            backgroundColor: illustration ? 'transparent' : tokens.surfaceElevated,
            borderWidth: illustration ? 0 : 1,
            borderColor: tokens.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {illustration ?? icon ?? <SparkIllustration color={accentColor} size={64} />}
        </View>
        <Text variant="titleMd" style={{ textAlign: 'center', marginTop: 2 }}>
          {title}
        </Text>
        {description ? (
          <Text
            variant="bodyMd"
            tone="muted"
            style={{ textAlign: 'center', paddingHorizontal: spacing.md, maxWidth: 420 }}
          >
            {description}
          </Text>
        ) : null}
        {children ? <View style={{ marginTop: spacing.sm }}>{children}</View> : null}
      </View>
    </Card>
  );
}
