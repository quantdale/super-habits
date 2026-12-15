import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CUISINE_FILTERS,
  FOOD_ATLAS,
  getFoodIconUri,
  matchFoodIconForMealName,
  searchFoodAtlas,
} from '@/reboot/nutrition/foodAtlas';

describe('Global Low-Poly Food Atlas (90 icons)', () => {
  it('defines 90 unique globally diverse dishes with valid WebP icon assets on disk', () => {
    expect(FOOD_ATLAS.length).toBe(90);
    const ids = new Set(FOOD_ATLAS.map((f) => f.id));
    expect(ids.size).toBe(90);

    const foodsDir = path.resolve(process.cwd(), 'public/media/foods');
    for (const item of FOOD_ATLAS) {
      expect(item.calories).toBeGreaterThan(0);
      expect(getFoodIconUri(item.id)).toBe(`/media/foods/${item.id}.webp`);
      const diskPath = path.join(foodsDir, `${item.id}.webp`);
      expect(fs.existsSync(diskPath), `Missing generated icon: ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(1000);
    }

    // Every cuisine filter category is populated
    for (const filter of CUISINE_FILTERS) {
      if (filter.id === 'all') continue;
      const matches = searchFoodAtlas({ cuisine: filter.id });
      expect(matches.length).toBeGreaterThanOrEqual(9);
    }
  });

  it('searches cleanly across global cuisines, niche dishes, diacritics, and dietary tags', () => {
    expect(searchFoodAtlas({ query: 'adobo' }).some((f) => f.id === 'chicken_adobo')).toBe(true);
    expect(searchFoodAtlas({ query: 'filipino' }).map((f) => f.id)).toEqual(
      expect.arrayContaining(['chicken_adobo', 'sinigang', 'halo_halo']),
    );
    expect(searchFoodAtlas({ query: 'smorrebrod' }).some((f) => f.id === 'smorrebrod')).toBe(true);
    expect(searchFoodAtlas({ query: 'acai' }).some((f) => f.id === 'acai_bowl')).toBe(true);
    expect(searchFoodAtlas({ query: 'khachapuri' }).some((f) => f.id === 'khachapuri')).toBe(true);
    expect(searchFoodAtlas({ query: 'natto' }).some((f) => f.id === 'natto_bowl')).toBe(true);

    const plantHighProtein = searchFoodAtlas({ dietary: 'Plant-Based' });
    expect(plantHighProtein.length).toBeGreaterThanOrEqual(15);
    expect(plantHighProtein.every((f) => f.dietary.includes('Plant-Based'))).toBe(true);
  });

  it('keeps macro-to-calorie math realistic across all 90 approximate serving entries', () => {
    for (const item of FOOD_ATLAS) {
      const estimatedKcal = item.protein * 4 + item.carbs * 4 + item.fats * 9;
      expect(
        Math.abs(estimatedKcal - item.calories),
        `${item.id}: listed ${item.calories} kcal vs 4P+4C+9F=${estimatedKcal}`,
      ).toBeLessThanOrEqual(50);
    }
  });

  it('resolves logged meal diary names to matching low-poly icons without false positives', () => {
    expect(matchFoodIconForMealName('Avocado Sourdough & Poached Eggs')?.id).toBe('avocado_toast');
    expect(matchFoodIconForMealName('Honey Miso Salmon Bento Bowl')?.id).toBe('salmon_bento');
    expect(matchFoodIconForMealName('Iced Pistachio Matcha Latte')?.id).toBe('matcha_latte');
    expect(matchFoodIconForMealName('Filipino Chicken Adobo')?.id).toBe('chicken_adobo');
    expect(matchFoodIconForMealName('Georgian Adjaruli Khachapuri')?.id).toBe('khachapuri');

    // Unrelated generic or custom meal names must return null rather than a mismatched dish icon
    expect(matchFoodIconForMealName('Plain Morning Bowl')).toBeNull();
    expect(matchFoodIconForMealName('Custom Protein Snack')).toBeNull();
    expect(matchFoodIconForMealName('Fresh Grilled Dinner Plate')).toBeNull();
    expect(matchFoodIconForMealName('Homemade Herbal Tea')).toBeNull();
  });
});
