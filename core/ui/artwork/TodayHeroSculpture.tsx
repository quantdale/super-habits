import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';
import { decorativeArtworkProps } from './artworkCommon';

export type TodayHeroSculptureProps = {
  /** Edge length in dp. Defaults to 140. */
  size?: number;
};

/**
 * Momentum Mosaic Today hero sculpture:
 * Dimensional isometric lime check-cube + violet cylinder + golden octahedron
 * + geometric 4-point star sparkles.
 */
export function TodayHeroSculpture({ size = 140 }: TodayHeroSculptureProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160" {...decorativeArtworkProps}>
      <Defs>
        <LinearGradient id="todayVioletCyl" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#C9B8F7" />
          <Stop offset="0.55" stopColor="#A991E5" />
          <Stop offset="1" stopColor="#7A5EC2" />
        </LinearGradient>
        <LinearGradient id="todayLimeTop" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#E9F9C6" />
          <Stop offset="1" stopColor="#CBEB8F" />
        </LinearGradient>
      </Defs>

      {/* Soft ambient ground shadows */}
      <Ellipse cx={42} cy={126} rx={22} ry={6.5} fill="#24331C" opacity={0.14} />
      <Ellipse cx={82} cy={136} rx={36} ry={9} fill="#24331C" opacity={0.18} />
      <Ellipse cx={126} cy={122} rx={18} ry={5.5} fill="#24331C" opacity={0.13} />

      {/* Back-left: dimensional violet cylinder */}
      <Path
        d="M24 54 L24 114 C24 120.5 32.5 125 43 125 C53.5 125 62 120.5 62 114 L62 54 Z"
        fill="url(#todayVioletCyl)"
      />
      <Ellipse cx={43} cy={54} rx={19} ry={8.5} fill="#EFE9FC" />
      <Ellipse cx={43} cy={54} rx={13} ry={5} fill="#DED0FA" opacity={0.7} />

      {/* Back-right: dimensional golden octahedron */}
      <Polygon points="124,28 102,68 124,78" fill="#FFF0B8" />
      <Polygon points="124,28 146,68 124,78" fill="#F4BD4A" />
      <Polygon points="102,68 124,116 124,78" fill="#DFA028" />
      <Polygon points="146,68 124,116 124,78" fill="#B57B16" />

      {/* Center-front: dimensional isometric lime check-cube */}
      {/* Top face */}
      <Polygon points="82,56 120,76 82,96 44,76" fill="url(#todayLimeTop)" />
      {/* Left face */}
      <Polygon points="44,76 82,96 82,134 44,114" fill="#A1C964" />
      {/* Right face */}
      <Polygon points="120,76 82,96 82,134 120,114" fill="#78A33E" />

      {/* Subtle edge bevel on cube */}
      <Path
        d="M44 76 L82 96 L120 76"
        stroke="#F4FCE2"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity={0.85}
      />

      {/* Crisp geometric check emblem on cube top face */}
      <Path
        d="M68 76 L78 83 L98 69"
        stroke="#24331C"
        strokeWidth={5.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Geometric 4-point star sparkles */}
      <Path
        d="M78 20 L80.8 27.2 L88 30 L80.8 32.8 L78 40 L75.2 32.8 L68 30 L75.2 27.2 Z"
        fill="#FFFFFF"
      />
      <Path
        d="M22 30 L23.6 34.4 L28 36 L23.6 37.6 L22 42 L20.4 37.6 L16 36 L20.4 34.4 Z"
        fill="#FFE096"
      />
      <Path
        d="M144 96 L145.6 100.4 L150 102 L145.6 103.6 L144 108 L142.4 103.6 L138 102 L142.4 100.4 Z"
        fill="#FFFFFF"
      />

      {/* Small floating mosaic accent dots */}
      <Circle cx={99} cy={38} r={3.5} fill="#EE9679" />
      <Circle cx={28} cy={136} r={3} fill="#C6DBFF" />
    </Svg>
  );
}
