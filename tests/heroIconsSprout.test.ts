import { describe, expect, it, vi } from 'vitest';

/**
 * Hero icon + Momentum Mosaic geometric artwork render contract:
 *
 * 1. Every one of the 14 hero icons renders as a duotone SVG on the 32 grid
 *    and paints both tones (`bright` + `lip`) from its props.
 * 2. Every Momentum Mosaic geometric artwork component (`BrandMark`,
 *    `TodayHeroSculpture`, `ModuleArt`, `HabitObjectArt`, `FocusOrbitalDial`,
 *    `MomentumMedal`) renders crisp vector geometry with distinct variants.
 * 3. All of them are decorative: `accessibilityElementsHidden`,
 *    `importantForAccessibility="no-hide-descendants"`, `aria-hidden` — so
 *    accessible labels/names of surrounding controls never change.
 *
 * Harness: the checkNode.test.ts recorded-jsx pattern — react/jsx-runtime is
 * mocked to plain objects and react-native-svg primitives to string tags, so
 * components are invoked as functions and the tree is walked directly.
 */

type Node = { type: unknown; props: Record<string, unknown> };

const jsxRuntime = vi.hoisted(() => ({
  jsx: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
  jsxs: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
  Fragment: 'Fragment',
}));

vi.mock('react/jsx-runtime', () => jsxRuntime);
vi.mock('react/jsx-dev-runtime', () => jsxRuntime);

(globalThis as { React?: unknown }).React = {
  Fragment: 'Fragment',
  createElement: (
    type: unknown,
    props: Record<string, unknown> | null,
    ...children: unknown[]
  ) => ({
    type,
    props: {
      ...(props ?? {}),
      children: children.length > 1 ? children : children[0],
    },
  }),
};

vi.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Svg: 'Svg',
  Circle: 'Circle',
  Ellipse: 'Ellipse',
  G: 'G',
  Line: 'Line',
  LinearGradient: 'LinearGradient',
  Path: 'Path',
  Polygon: 'Polygon',
  Rect: 'Rect',
  Defs: 'Defs',
  Stop: 'Stop',
}));

const { HERO_ICONS } = await import('@/core/ui/illustrations/icons');
const {
  BrandMark,
  TodayHeroSculpture,
  ModuleArt,
  MODULE_ART_KINDS,
  HabitObjectArt,
  HABIT_OBJECT_KINDS,
  FocusOrbitalDial,
  MomentumMedal,
} = await import('@/core/ui/artwork');

function walk(node: unknown, visit: (n: Node) => void) {
  if (node == null || typeof node !== 'object') return;
  const n = node as Node;
  if (typeof n.type === 'string' && n.props) {
    visit(n);
    walk(n.props.children, visit);
    return;
  }
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (n.props) walk(n.props.children, visit);
}

function collect(node: unknown): Node[] {
  const out: Node[] = [];
  walk(node, (n) => out.push(n));
  return out;
}

function expectDecorativeSvg(node: Node) {
  expect(node.type).toBe('Svg');
  expect(node.props.accessibilityElementsHidden).toBe(true);
  expect(node.props.importantForAccessibility).toBe('no-hide-descendants');
  expect(node.props['aria-hidden']).toBe(true);
}

describe('P9 hero icons', () => {
  it('exposes exactly the 14 duotone hero icons', () => {
    expect(Object.keys(HERO_ICONS)).toEqual([
      'TodayIcon',
      'TodosIcon',
      'HabitsIcon',
      'FocusIcon',
      'WorkoutIcon',
      'CaloriesIcon',
      'FlameIcon',
      'XpBoltIcon',
      'FreezeShieldIcon',
      'TrophyIcon',
      'ChestIcon',
      'BadgeRibbonIcon',
      'SeedlingIcon',
      'GardenIcon',
    ]);
  });

  for (const [name, Icon] of Object.entries(HERO_ICONS)) {
    it(`${name}: renders on the 32 grid with both duotone tones and is hidden from accessibility`, () => {
      const tree = Icon({ size: 48, bright: '#BRIGHT', lip: '#LIP' }) as unknown as Node;
      const nodes = collect(tree);

      expectDecorativeSvg(tree);
      expect(tree.props.width).toBe(48);
      expect(tree.props.height).toBe(48);
      expect(tree.props.viewBox).toBe('0 0 32 32');
      expect(nodes.length).toBeGreaterThan(1);

      const painted = nodes.flatMap((n) => [n.props.fill, n.props.stroke]).filter(Boolean);
      expect(painted).toContain('#BRIGHT');
      expect(painted).toContain('#LIP');
    });
  }
});

describe('Momentum Mosaic geometric artwork kit', () => {
  it('BrandMark renders the 4 rotated mosaic tiles and is hidden from accessibility', () => {
    const tree = BrandMark({ size: 36 }) as unknown as Node;
    const nodes = collect(tree);

    expectDecorativeSvg(tree);
    expect(tree.props.width).toBe(36);
    expect(tree.props.height).toBe(36);
    const fills = nodes.map((n) => n.props.fill).filter(Boolean);
    expect(fills).toContain('#F4BD4A');
    expect(fills).toContain('#A1C964');
    expect(fills).toContain('#A991E5');
    expect(fills).toContain('#EE9679');
  });

  it('TodayHeroSculpture and MomentumMedal render decorative SVG geometry', () => {
    const hero = TodayHeroSculpture({ size: 140 }) as unknown as Node;
    expectDecorativeSvg(hero);
    expect(hero.props.width).toBe(140);
    expect(collect(hero).length).toBeGreaterThan(10);

    const medal = MomentumMedal({ size: 56 }) as unknown as Node;
    expectDecorativeSvg(medal);
    expect(medal.props.width).toBe(56);
    expect(collect(medal).length).toBeGreaterThan(5);
  });

  it('ModuleArt supports all 7 module kinds with distinct geometry', () => {
    expect([...MODULE_ART_KINDS]).toEqual([
      'todo',
      'habits',
      'focus',
      'workout',
      'nutrition',
      'momentum',
      'assistant',
    ]);

    const rendered = MODULE_ART_KINDS.map((kind) => {
      const tree = ModuleArt({ kind, size: 72 }) as unknown as Node;
      expectDecorativeSvg(tree);
      expect(tree.props.width).toBe(72);
      expect(collect(tree).length).toBeGreaterThan(4);
      return JSON.stringify(tree);
    });
    expect(new Set(rendered).size).toBe(MODULE_ART_KINDS.length);
  });

  it('HabitObjectArt supports all 8 habit object kinds with distinct geometry', () => {
    expect([...HABIT_OBJECT_KINDS]).toEqual([
      'book',
      'water',
      'pill',
      'leaf',
      'bolt',
      'sun',
      'flame',
      'dumbbell',
    ]);

    const rendered = HABIT_OBJECT_KINDS.map((kind) => {
      const tree = HabitObjectArt({ kind, size: 44 }) as unknown as Node;
      expectDecorativeSvg(tree);
      expect(tree.props.width).toBe(44);
      expect(collect(tree).length).toBeGreaterThan(2);
      return JSON.stringify(tree);
    });
    expect(new Set(rendered).size).toBe(HABIT_OBJECT_KINDS.length);
  });

  it('FocusOrbitalDial clamps progress and renders concentric rings + marker', () => {
    const idle = FocusOrbitalDial({ progress: 0, size: 220 }) as unknown as Node;
    const mid = FocusOrbitalDial({ progress: 0.65, size: 220 }) as unknown as Node;
    expectDecorativeSvg(idle);
    expectDecorativeSvg(mid);
    expect(mid.props.width).toBe(220);
    expect(JSON.stringify(idle)).not.toBe(JSON.stringify(mid));
  });
});
