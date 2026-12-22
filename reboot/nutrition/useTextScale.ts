import { useState } from 'react';
import { useWindowDimensions, type LayoutChangeEvent } from 'react-native';

/**
 * How much larger than designed text is drawn. Devices report it as `fontScale`,
 * but browsers that enlarge only text always report 1, so one line of text whose
 * designed height is known is measured too: give `onLineLayout` to that text.
 */
export function useTextScale(lineHeight: number) {
  const { fontScale } = useWindowDimensions();
  const [measured, setMeasured] = useState(1);
  return {
    textScale: Math.max(fontScale, measured),
    onLineLayout: (event: LayoutChangeEvent) =>
      setMeasured(Math.round((event.nativeEvent.layout.height / lineHeight) * 20) / 20),
  };
}
