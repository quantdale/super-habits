import Svg, { G, Rect } from 'react-native-svg';
import { decorativeArtworkProps } from './artworkCommon';

export type BrandMarkProps = {
  /** Edge length in dp. Crisp from 24px to 64px+. Defaults to 36. */
  size?: number;
};

/**
 * Momentum Mosaic 4-tile geometric brand mark.
 * Four rounded mosaic tiles (#F4BD4A butter, #A1C964 lime, #A991E5 lavender,
 * #EE9679 peach) rotated -8deg for a crisp, resolution-independent emblem.
 */
export function BrandMark({ size = 36 }: BrandMarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" {...decorativeArtworkProps}>
      <G transform="rotate(-8 20 20)">
        {/* Top-left: warm butter gold */}
        <Rect x={5} y={5} width={13.5} height={13.5} rx={4} fill="#F4BD4A" />
        <Rect x={6.8} y={6.8} width={5.2} height={2.4} rx={1.2} fill="#FFF2C2" opacity={0.75} />

        {/* Top-right: fresh mosaic lime */}
        <Rect x={21.5} y={5} width={13.5} height={13.5} rx={4} fill="#A1C964" />
        <Rect x={23.3} y={6.8} width={5.2} height={2.4} rx={1.2} fill="#E6F7C3" opacity={0.75} />

        {/* Bottom-left: soft mosaic lavender */}
        <Rect x={5} y={21.5} width={13.5} height={13.5} rx={4} fill="#A991E5" />
        <Rect x={6.8} y={23.3} width={5.2} height={2.4} rx={1.2} fill="#ECE5FC" opacity={0.75} />

        {/* Bottom-right: warm mosaic peach */}
        <Rect x={21.5} y={21.5} width={13.5} height={13.5} rx={4} fill="#EE9679" />
        <Rect x={23.3} y={23.3} width={5.2} height={2.4} rx={1.2} fill="#FFE3D6" opacity={0.75} />
      </G>
    </Svg>
  );
}
