import { useRef, useState, type ReactNode } from 'react';
import { Platform, type StyleProp, View, type ViewStyle } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { useAppTheme } from '@/core/providers/themeContext';
import { Card } from './Card';
import { SwipeRightActions } from './SwipeRightActions';
import { USE_NATIVE_DRIVER } from './nativeDriver';

type Props = {
  children: ReactNode;
  accentColor?: string;
  /** Extra styles applied to the outer fixed container (e.g. flex: 1, marginBottom). */
  style?: StyleProp<ViewStyle>;
  /** When true, reduces action button width for compact layouts. */
  compact?: boolean;
  onEdit: () => void;
  onDelete: () => void;
};

const STRIP_WIDTH = 4;

/**
 * A card whose outline (border, background, shadow) stays fixed while the row
 * slides left on swipe. A left accent strip (inside the outline) marks rows as
 * swipeable and matches section color when provided.
 */
export function SwipeableCard({ children, accentColor, style, compact, onEdit, onDelete }: Props) {
  const { tokens } = useAppTheme();
  const swipeableRef = useRef<Swipeable>(null);
  const [actionsVisible, setActionsVisible] = useState(false);
  const stripColor = accentColor ?? tokens.border;

  const handleEdit = () => {
    swipeableRef.current?.close();
    onEdit();
  };

  const handleDelete = () => {
    swipeableRef.current?.close();
    onDelete();
  };

  return (
    <Card variant="standard" className="mb-0 overflow-hidden" innerClassName="p-0" style={style}>
      <Swipeable
        ref={swipeableRef}
        // Swipeable defaults to the native driver, which react-native-web
        // lacks: it warns in the console and falls back to JS anyway.
        useNativeAnimations={USE_NATIVE_DRIVER}
        onSwipeableWillOpen={Platform.OS === 'web' ? () => setActionsVisible(true) : undefined}
        onSwipeableWillClose={Platform.OS === 'web' ? () => setActionsVisible(false) : undefined}
        renderRightActions={() => (
          <SwipeRightActions
            editColor={accentColor ?? tokens.textMuted}
            onEdit={handleEdit}
            onDelete={handleDelete}
            compact={compact}
            visible={actionsVisible}
          />
        )}
        rightThreshold={40}
        overshootRight={false}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'stretch',
            backgroundColor: tokens.surface,
          }}
        >
          <View style={{ width: STRIP_WIDTH, backgroundColor: stripColor }} />
          <View
            style={{
              flex: 1,
              paddingVertical: 12,
              paddingLeft: 12,
              paddingRight: 16,
            }}
          >
            {children}
          </View>
        </View>
      </Swipeable>
    </Card>
  );
}
