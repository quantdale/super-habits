import Svg, { Circle, G, Line, Polygon } from 'react-native-svg';
import { decorativeArtworkProps } from './artworkCommon';

export type FocusOrbitalDialProps = {
  /** Progress from 0 to 1 (clamped internally). */
  progress: number;
  /** Edge length in dp. Defaults to 220. */
  size?: number;
  /** Active orbital arc & marker accent color. Defaults to #A991E5. */
  accentColor?: string;
  /** Base orbital track color. Defaults to rgba(255, 255, 255, 0.22). */
  trackColor?: string;
  /** Stroke width of the main orbital arc. Defaults to 10. */
  strokeWidth?: number;
};

/**
 * Concentric SVG orbital timer dial for the Momentum Mosaic Focus stage.
 * Features an outer halo, main progress orbit, subtle dashed inner ring,
 * cardinal ticks, and a faceted orbital marker at the current progress tip.
 */
export function FocusOrbitalDial({
  progress,
  size = 220,
  accentColor = '#A991E5',
  trackColor = 'rgba(255, 255, 255, 0.22)',
  strokeWidth = 10,
}: FocusOrbitalDialProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const center = 110;
  const outerRadius = 96;
  const mainRadius = 86;
  const innerRadius = 70;
  const circumference = 2 * Math.PI * mainRadius;
  const dashOffset = circumference * (1 - clamped);

  // Compute faceted marker position along the main orbit starting at 12 o'clock (-90deg)
  const angleRad = (clamped * 360 - 90) * (Math.PI / 180);
  const markerX = center + mainRadius * Math.cos(angleRad);
  const markerY = center + mainRadius * Math.sin(angleRad);
  const r = 6.5;
  const markerPoints = `${markerX},${markerY - r} ${markerX + r},${markerY} ${markerX},${markerY + r} ${markerX - r},${markerY}`;

  return (
    <Svg width={size} height={size} viewBox="0 0 220 220" {...decorativeArtworkProps}>
      {/* Outer subtle halo */}
      <Circle
        cx={center}
        cy={center}
        r={outerRadius}
        fill="none"
        stroke={trackColor}
        strokeWidth={1.5}
        opacity={0.55}
      />

      {/* Subtle dashed inner ring */}
      <Circle
        cx={center}
        cy={center}
        r={innerRadius}
        fill="none"
        stroke={trackColor}
        strokeWidth={1.8}
        strokeDasharray="4 7"
        opacity={0.7}
      />

      {/* Cardinal precision ticks */}
      <G stroke={trackColor} strokeWidth={2} strokeLinecap="round" opacity={0.8}>
        <Line x1={center} y1={10} x2={center} y2={17} />
        <Line x1={center} y1={203} x2={center} y2={210} />
        <Line x1={10} y1={center} x2={17} y2={center} />
        <Line x1={203} y1={center} x2={210} y2={center} />
      </G>

      {/* Main orbital track */}
      <Circle
        cx={center}
        cy={center}
        r={mainRadius}
        fill="none"
        stroke={trackColor}
        strokeWidth={strokeWidth}
      />

      {/* Active progress arc */}
      {clamped > 0 ? (
        <Circle
          cx={center}
          cy={center}
          r={mainRadius}
          fill="none"
          stroke={accentColor}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${center} ${center})`}
        />
      ) : null}

      {/* Faceted orbital marker at progress tip */}
      <Polygon points={markerPoints} fill={accentColor} stroke="#FFFFFF" strokeWidth={2} />
    </Svg>
  );
}
