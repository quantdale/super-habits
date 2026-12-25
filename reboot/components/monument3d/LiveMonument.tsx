import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { MonumentMedallion } from '@/reboot/components/monument3d/MonumentMedallion';
import {
  LiveMonumentView,
  cachedMonumentStill,
  monumentLevel,
  renderMonumentStill,
} from '@/reboot/components/monument3d/liveMonumentScene';
import type { MonumentMeta } from '@/reboot/progression/almanacCatalog';

type MonumentProps = {
  monument: MonumentMeta;
  structuralStage: number;
  embellishmentTier: number;
};

/** Building centre from the right edge, so the text on the left stays clear. */
const SIDE_ROOM = 113;

/**
 * Today's building in 3D, filling its card. Drag to turn it, flick to spin it, tap for a hello.
 * Phones apps and browsers without WebGL get the flat drawing of the same building.
 */
export function LiveMonument({
  monument,
  structuralStage,
  embellishmentTier,
  placement,
  accessibilityLabel,
  onTurn,
}: MonumentProps & {
  /** `side` leaves the left of the card for text, `center` the top. */
  placement: 'side' | 'center';
  accessibilityLabel: string;
  onTurn: () => void;
}) {
  const { palette } = useWorldTheme();
  const { reduceMotion } = useRebootFX();
  const host = useRef<HTMLDivElement | null>(null);
  const view = useRef<LiveMonumentView | null>(null);
  const [flat, setFlat] = useState(Platform.OS !== 'web');
  const level = monumentLevel(structuralStage, embellishmentTier);
  const latest = useRef({
    level,
    look: { background: palette.sky, dark: palette.isDark },
    calm: reduceMotion,
    placement,
    accessibilityLabel,
    onTurn,
  });

  useEffect(() => {
    const look = { background: palette.sky, dark: palette.isDark };
    latest.current = { level, look, calm: reduceMotion, placement, accessibilityLabel, onTurn };
    const live = view.current;
    if (!live) return;
    live.setLevel(level);
    live.setLook(look);
    live.setCalm(reduceMotion);
    live.canvas.setAttribute('aria-label', accessibilityLabel);
  }, [level, palette.sky, palette.isDark, reduceMotion, placement, accessibilityLabel, onTurn]);

  useEffect(() => {
    const box = host.current;
    if (Platform.OS !== 'web' || flat || !box) return undefined;
    let disconnect: (() => void) | undefined;
    // After the first paint, so opening the studio never waits for the scene.
    const start = window.setTimeout(() => {
      let live: LiveMonumentView;
      try {
        const { level: parts, look, calm } = latest.current;
        live = new LiveMonumentView(monument.id, parts, look, calm);
      } catch {
        setFlat(true);
        return;
      }
      view.current = live;
      live.onTurn = () => latest.current.onTurn();
      const { canvas } = live;
      canvas.tabIndex = 0;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', latest.current.accessibilityLabel);
      Object.assign(canvas.style, {
        display: 'block',
        width: '100%',
        height: '100%',
        cursor: 'grab',
        touchAction: 'pan-y',
        outlineOffset: '-4px',
        borderRadius: 'inherit',
      });
      box.appendChild(canvas);
      const fit = () => {
        const { clientWidth: width, clientHeight: height } = box;
        if (latest.current.placement === 'center') live.resize(width, height, 0, height * 0.02);
        else live.resize(width, height, width / 2 - Math.max(SIDE_ROOM, width * 0.24), 12);
      };
      fit();
      const sizes = new ResizeObserver(fit);
      sizes.observe(box);
      let onScreen = false;
      const update = () => live.setVisible(onScreen && !document.hidden);
      const sight = new IntersectionObserver((entries) => {
        onScreen = entries.some((entry) => entry.isIntersecting);
        update();
      });
      sight.observe(box);
      document.addEventListener('visibilitychange', update);
      disconnect = () => {
        sizes.disconnect();
        sight.disconnect();
        document.removeEventListener('visibilitychange', update);
        live.dispose();
        view.current = null;
      };
    }, 0);
    return () => {
      window.clearTimeout(start);
      disconnect?.();
    };
  }, [monument.id, flat]);

  if (flat) {
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={{
          position: 'absolute',
          top: placement === 'center' ? 96 : 28,
          right: placement === 'center' ? 0 : 18,
          left: placement === 'center' ? 0 : undefined,
          alignItems: 'center',
        }}
      >
        <MonumentMedallion
          monument={monument}
          size={placement === 'center' ? 220 : 172}
          structuralStage={structuralStage}
          embellishmentTier={embellishmentTier}
        />
      </View>
    );
  }
  return (
    <div
      ref={host}
      style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', overflow: 'hidden' }}
    />
  );
}

/** The same building standing still, for a small card. Decorative: the card names it. */
export function MonumentStill({
  monument,
  structuralStage,
  embellishmentTier,
  size,
}: MonumentProps & { size: number }) {
  const { palette } = useWorldTheme();
  const level = monumentLevel(structuralStage, embellishmentTier);
  const { sky: background, isDark: dark } = palette;
  const wanted = `${monument.id}|${level}|${background}`;
  const [drawn, setDrawn] = useState<{ key: string; picture: string | null }>(() => ({
    key: wanted,
    picture: cachedMonumentStill(monument.id, level, { background, dark }),
  }));
  const [flat, setFlat] = useState(Platform.OS !== 'web');

  useEffect(() => {
    if (flat || Platform.OS !== 'web') return undefined;
    // Waits for a quiet moment; the previous picture stays until the new one is ready.
    const draw = window.setTimeout(() => {
      try {
        const picture = renderMonumentStill(monument.id, level, { background, dark });
        setDrawn({ key: wanted, picture });
      } catch {
        setFlat(true);
      }
    }, 60);
    return () => window.clearTimeout(draw);
  }, [flat, wanted, monument.id, level, background, dark]);

  if (flat) {
    return (
      <MonumentMedallion
        monument={monument}
        size={Math.round(size * 0.86)}
        structuralStage={structuralStage}
        embellishmentTier={embellishmentTier}
      />
    );
  }
  return (
    <View style={{ width: size, height: size }}>
      {drawn.picture ? (
        <Image
          accessibilityIgnoresInvertColors
          source={{ uri: drawn.picture }}
          style={{ width: size, height: size }}
        />
      ) : null}
    </View>
  );
}
