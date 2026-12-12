import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { decorativeArtworkProps } from './artworkCommon';

export type MomentumMedalProps = {
  /** Edge length in dp. Defaults to 56. */
  size?: number;
};

/**
 * Golden geometric scalloped/hexagonal lightning medal emblem for Momentum XP & levels.
 */
export function MomentumMedal({ size = 56 }: MomentumMedalProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80" {...decorativeArtworkProps}>
      {/* Scalloped 12-point outer sunburst crest */}
      <Polygon
        points="40,4 48,11 58,9 62,18 71,22 69,32 76,40 69,48 71,58 62,62 58,71 48,69 40,76 32,69 22,71 18,62 9,58 11,48 4,40 11,32 9,22 18,18 22,9 32,11"
        fill="#E0A52E"
      />

      {/* Faceted hexagonal inner shield */}
      <Polygon points="40,12 64,26 64,54 40,68 16,54 16,26" fill="#F4BD4A" />
      {/* Top-left bright facet */}
      <Polygon points="40,12 64,26 40,40 16,26" fill="#FFE8A3" />
      {/* Bottom-right deep facet */}
      <Polygon points="64,26 64,54 40,68 40,40" fill="#DC9E24" />

      {/* Crisp inner bevel ring */}
      <Circle cx={40} cy={40} r={19} fill="none" stroke="#FFF6D6" strokeWidth={2} opacity={0.85} />

      {/* Centered geometric lightning bolt */}
      <Polygon points="43,21 29,42 39,42 36,59 51,37 41,37" fill="#302B22" />

      {/* Top-right geometric glint */}
      <Path
        d="M64 10 L65.4 13.6 L69 15 L65.4 16.4 L64 20 L62.6 16.4 L59 15 L62.6 13.6 Z"
        fill="#FFFFFF"
      />
    </Svg>
  );
}
