import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import { decorativeArtworkProps, type HabitObjectKind } from './artworkCommon';

export type { HabitObjectKind } from './artworkCommon';

export type HabitObjectArtProps = {
  kind: HabitObjectKind;
  /** Edge length in dp. Defaults to 44. */
  size?: number;
};

/**
 * Expressive 2D-dimensional geometric habit object illustrations.
 */
export function HabitObjectArt({ kind, size = 44 }: HabitObjectArtProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" {...decorativeArtworkProps}>
      {renderHabitObject(kind)}
    </Svg>
  );
}

function renderHabitObject(kind: HabitObjectKind) {
  switch (kind) {
    case 'book':
      return (
        <G transform="rotate(-6 32 32)">
          {/* Spine & back cover */}
          <Rect x={14} y={10} width={34} height={44} rx={5} fill="#4A7CC7" />
          {/* Page edge */}
          <Rect x={18} y={12} width={32} height={40} rx={4} fill="#F7F5EE" />
          {/* Front cover */}
          <Rect x={14} y={10} width={30} height={38} rx={4} fill="#8BB7F0" />
          {/* Cover spine highlight */}
          <Rect x={18} y={14} width={4} height={30} rx={2} fill="#C6DBFF" opacity={0.85} />
          {/* Bookmark ribbon */}
          <Polygon points="35,44 41,44 41,56 38,52 35,56" fill="#EE9679" />
        </G>
      );

    case 'water':
      return (
        <G>
          {/* Outer droplet */}
          <Path
            d="M32 8 C32 8 14 28 14 40 C14 50 22 57 32 57 C42 57 50 50 50 40 C50 28 32 8 32 8 Z"
            fill="#7BA7E8"
          />
          {/* Left bright facet */}
          <Path
            d="M32 8 C32 8 14 28 14 40 C14 50 22 57 32 57 L32 8 Z"
            fill="#C6DBFF"
            opacity={0.7}
          />
          {/* Specular gleam */}
          <Path
            d="M22 36 C21.5 41 23.5 46 27 48.5"
            stroke="#FFFFFF"
            strokeWidth={3.2}
            strokeLinecap="round"
            fill="none"
          />
        </G>
      );

    case 'pill':
      return (
        <G transform="rotate(-38 32 32)">
          {/* Full capsule shadow base */}
          <Rect x={10} y={21} width={44} height={22} rx={11} fill="#A991E5" />
          {/* Peach half */}
          <Path d="M32 21 L21 21 A11 11 0 0 0 21 43 L32 43 Z" fill="#EE9679" />
          {/* Center seam */}
          <Line x1={32} y1={21} x2={32} y2={43} stroke="#FFFFFF" strokeWidth={1.6} opacity={0.65} />
          {/* Top specular bar */}
          <Rect x={17} y={25} width={28} height={4} rx={2} fill="#FFFFFF" opacity={0.5} />
        </G>
      );

    case 'leaf':
      return (
        <G>
          {/* Main geometric leaf body */}
          <Path
            d="M52 12 C32 12 14 24 14 46 C14 48 15 50 18 50 C40 50 52 32 52 12 Z"
            fill="#A1C964"
          />
          {/* Upper lighter facet */}
          <Path d="M52 12 C32 12 14 24 14 46 L52 12 Z" fill="#D1ED9A" />
          {/* Stem & central vein */}
          <Path
            d="M12 52 L44 20"
            stroke="#3F6A20"
            strokeWidth={3.2}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d="M26 38 L26 28 M34 30 L42 30"
            stroke="#3F6A20"
            strokeWidth={2.4}
            strokeLinecap="round"
            fill="none"
          />
        </G>
      );

    case 'bolt':
      return (
        <G>
          {/* Right deeper facet */}
          <Polygon points="37,8 17,36 31,36 27,56 47,28 33,28" fill="#E0A52E" />
          {/* Left bright facet */}
          <Polygon points="37,8 17,36 31,36 33,28" fill="#FFE096" />
          <Polygon points="31,36 27,56 38,40" fill="#F4BD4A" />
        </G>
      );

    case 'sun':
      return (
        <G>
          {/* 8 crisp geometric rays */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <Rect
              key={angle}
              x={29.5}
              y={7}
              width={5}
              height={9}
              rx={2.5}
              fill="#F4BD4A"
              transform={`rotate(${angle} 32 32)`}
            />
          ))}
          <Circle cx={32} cy={32} r={14} fill="#F4BD4A" />
          <Circle cx={30} cy={30} r={9.5} fill="#FFE096" />
        </G>
      );

    case 'flame':
      return (
        <G>
          {/* Outer peach flame */}
          <Path
            d="M34 8 C34 8 49 22 49 37 C49 48 41.5 56 32 56 C22.5 56 15 48 15 37 C15 29 20 22 23 19 C22 25 25 27 25 27 C25 18 34 8 34 8 Z"
            fill="#EE9679"
          />
          {/* Inner butter-gold core */}
          <Path
            d="M33 25 C33 25 42 33 42 42 C42 48.5 37.5 53 32 53 C26.5 53 22 48.5 22 42 C22 36 27 31 33 25 Z"
            fill="#FFE096"
          />
          {/* Hot center drop */}
          <Circle cx={32} cy={45} r={4.5} fill="#FFFFFF" opacity={0.85} />
        </G>
      );

    case 'dumbbell':
      return (
        <G transform="rotate(-28 32 32)">
          <Rect x={18} y={28.5} width={28} height={7} rx={3.5} fill="#463028" />
          <Rect x={8} y={22} width={7} height={20} rx={3} fill="#C76746" />
          <Rect x={15} y={16} width={8.5} height={32} rx={3.5} fill="#EE9679" />
          <Rect x={40.5} y={16} width={8.5} height={32} rx={3.5} fill="#EE9679" />
          <Rect x={49} y={22} width={7} height={20} rx={3} fill="#C76746" />
        </G>
      );
  }
}
