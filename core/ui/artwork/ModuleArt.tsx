import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import { decorativeArtworkProps, type ModuleArtKind } from './artworkCommon';

export type { ModuleArtKind } from './artworkCommon';

export type ModuleArtProps = {
  kind: ModuleArtKind;
  /** Edge length in dp. Defaults to 64. */
  size?: number;
};

/**
 * Momentum Mosaic module geometric artwork family.
 * Resolution-independent dimensional geometry — never mascots or clipart.
 */
export function ModuleArt({ kind, size = 64 }: ModuleArtProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" {...decorativeArtworkProps}>
      {renderModuleArt(kind)}
    </Svg>
  );
}

function renderModuleArt(kind: ModuleArtKind) {
  switch (kind) {
    case 'todo':
      // Isometric sky-blue check cube
      return (
        <G>
          <Ellipse cx={48} cy={83} rx={26} ry={5.5} fill="#1E2E4A" opacity={0.14} />
          {/* Top face */}
          <Polygon points="48,16 78,32 48,48 18,32" fill="#DCEBFF" />
          {/* Left face */}
          <Polygon points="18,32 48,48 48,78 18,62" fill="#8BB7F0" />
          {/* Right face */}
          <Polygon points="78,32 48,48 48,78 78,62" fill="#4A7CC7" />
          {/* Check mark across front-right / top */}
          <Path
            d="M36 32 L45 38.5 L61 26.5"
            stroke="#1E2E4A"
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          {/* Floating accent sparkle */}
          <Path
            d="M79 14 L80.8 18.2 L85 20 L80.8 21.8 L79 26 L77.2 21.8 L73 20 L77.2 18.2 Z"
            fill="#F4BD4A"
          />
        </G>
      );

    case 'habits':
      // Stacked lime isometric prisms rising in momentum steps
      return (
        <G>
          <Ellipse cx={48} cy={83} rx={28} ry={5.5} fill="#24331C" opacity={0.14} />
          {/* Bottom prism */}
          <Polygon points="48,52 76,63 48,74 20,63" fill="#E3F6B8" />
          <Polygon points="20,63 48,74 48,82 20,71" fill="#A1C964" />
          <Polygon points="76,63 48,74 48,82 76,71" fill="#6F9B38" />
          {/* Middle prism */}
          <Polygon points="48,35 72,45 48,55 24,45" fill="#DDF4AE" />
          <Polygon points="24,45 48,55 48,63 24,53" fill="#97C356" />
          <Polygon points="72,45 48,55 48,63 72,53" fill="#648F30" />
          {/* Top prism */}
          <Polygon points="48,18 68,27 48,36 28,27" fill="#F0FBD6" />
          <Polygon points="28,27 48,36 48,44 28,35" fill="#A1C964" />
          <Polygon points="68,27 48,36 48,44 68,35" fill="#73A13B" />
          {/* Sparkle */}
          <Circle cx={78} cy={24} r={3.5} fill="#F4BD4A" />
        </G>
      );

    case 'focus':
      // Geometric lavender orbital timer crest
      return (
        <G>
          <Ellipse cx={48} cy={84} rx={22} ry={4.5} fill="#2A223D" opacity={0.15} />
          {/* Top crown */}
          <Rect x={40} y={10} width={16} height={6} rx={3} fill="#5E43A6" />
          <Rect x={45} y={15} width={6} height={6} fill="#886EC9" />
          {/* Outer bezel */}
          <Circle cx={48} cy={50} r={30} fill="#A991E5" />
          {/* Dial face */}
          <Circle cx={48} cy={50} r={24} fill="#EFE9FC" />
          {/* Dashed inner orbital ring */}
          <Circle
            cx={48}
            cy={50}
            r={18}
            fill="none"
            stroke="#A991E5"
            strokeWidth={2}
            strokeDasharray="4 4"
          />
          {/* Progress arc wedge */}
          <Path
            d="M48 32 A18 18 0 0 1 66 50"
            stroke="#5E43A6"
            strokeWidth={4.5}
            strokeLinecap="round"
            fill="none"
          />
          {/* Clock hands */}
          <Line
            x1={48}
            y1={50}
            x2={48}
            y2={37}
            stroke="#2A223D"
            strokeWidth={3.5}
            strokeLinecap="round"
          />
          <Line
            x1={48}
            y1={50}
            x2={58}
            y2={54}
            stroke="#5E43A6"
            strokeWidth={3.2}
            strokeLinecap="round"
          />
          <Circle cx={48} cy={50} r={3.6} fill="#2A223D" />
        </G>
      );

    case 'workout':
      // Tilted dimensional geometric dumbbell
      return (
        <G>
          <Ellipse cx={48} cy={83} rx={26} ry={5} fill="#463028" opacity={0.14} />
          <G transform="rotate(-28 48 48)">
            {/* Center handle bar */}
            <Rect x={26} y={43} width={44} height={10} rx={5} fill="#463028" />
            <Rect x={34} y={45} width={28} height={3} rx={1.5} fill="#7B5E54" opacity={0.65} />
            {/* Left plates */}
            <Rect x={11} y={32} width={10} height={32} rx={4} fill="#C76746" />
            <Rect x={21} y={24} width={12} height={48} rx={5} fill="#EE9679" />
            <Rect x={23} y={27} width={3.5} height={18} rx={1.75} fill="#FFE2D5" opacity={0.75} />
            {/* Right plates */}
            <Rect x={63} y={24} width={12} height={48} rx={5} fill="#EE9679" />
            <Rect x={75} y={32} width={10} height={32} rx={4} fill="#C76746" />
            <Rect x={65} y={27} width={3.5} height={18} rx={1.75} fill="#FFE2D5" opacity={0.75} />
          </G>
        </G>
      );

    case 'nutrition':
      // Layered geometric nutrition plate with macro segments
      return (
        <G>
          <Ellipse cx={48} cy={83} rx={26} ry={5} fill="#1D3831" opacity={0.14} />
          {/* Outer rim */}
          <Circle cx={48} cy={48} r={32} fill="#8FD6BF" />
          {/* Inner plate */}
          <Circle cx={48} cy={48} r={25} fill="#EAF9F4" />
          {/* Geometric macro quadrants */}
          <Path d="M48 48 L48 27 A21 21 0 0 1 69 48 Z" fill="#A1C964" />
          <Path d="M48 48 L69 48 A21 21 0 0 1 48 69 Z" fill="#F4BD4A" />
          <Path d="M48 48 L48 69 A21 21 0 0 1 27 48 Z" fill="#EE9679" />
          <Path d="M48 48 L27 48 A21 21 0 0 1 48 27 Z" fill="#BCE9DB" />
          {/* Center divider & core */}
          <Circle cx={48} cy={48} r={8.5} fill="#FFFFFF" />
          <Circle cx={48} cy={48} r={4} fill="#1F6E57" />
        </G>
      );

    case 'momentum':
      // Golden hexagonal lightning bolt crest
      return (
        <G>
          <Ellipse cx={48} cy={84} rx={22} ry={4.5} fill="#302B22" opacity={0.15} />
          {/* Outer hexagon */}
          <Polygon points="48,10 80,28 80,66 48,84 16,66 16,28" fill="#E0A52E" />
          {/* Upper-left highlight facet */}
          <Polygon points="48,15 75,30 48,47 21,30" fill="#FFEBA8" />
          {/* Lower-left facet */}
          <Polygon points="21,30 48,47 48,79 21,64" fill="#F4BD4A" />
          {/* Lower-right facet */}
          <Polygon points="75,30 48,47 48,79 75,64" fill="#DCA028" />
          {/* Crisp geometric lightning bolt */}
          <Polygon points="52,25 35,51 47,51 43,70 61,44 49,44" fill="#302B22" />
        </G>
      );

    case 'assistant':
      // Faceted violet 4-point geometric spark
      return (
        <G>
          <Ellipse cx={48} cy={84} rx={20} ry={4.5} fill="#2A223D" opacity={0.14} />
          {/* Subtle orbital ring */}
          <Ellipse
            cx={48}
            cy={48}
            rx={34}
            ry={14}
            fill="none"
            stroke="#C7B6F5"
            strokeWidth={2.2}
            transform="rotate(-24 48 48)"
          />
          {/* Main 4-point faceted star */}
          <Polygon points="48,12 56,40 48,48 40,40" fill="#EFE9FC" />
          <Polygon points="84,48 56,56 48,48 56,40" fill="#C4B1F4" />
          <Polygon points="48,84 40,56 48,48 56,56" fill="#7D5EC9" />
          <Polygon points="12,48 40,40 48,48 40,56" fill="#A991E5" />
          {/* Satellite diamond */}
          <Polygon points="76,18 80,24 76,30 72,24" fill="#F4BD4A" />
          <Circle cx={22} cy={72} r={3.5} fill="#A1C964" />
        </G>
      );
  }
}
