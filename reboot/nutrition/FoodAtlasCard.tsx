import React, { useMemo, useState } from 'react';
import { Image, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  CUISINE_FILTERS,
  DIETARY_FILTERS,
  FOOD_ATLAS,
  getFoodIconUri,
  searchFoodAtlas,
  type CuisineCategory,
  type DietaryTag,
  type FoodAtlasItem,
} from '@/reboot/nutrition/foodAtlas';
import { STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import type { MealCourseId } from '@/reboot/progression/livingWorlds';
import { macroSummary, mealCourseLabel } from '@/reboot/nutrition/mealLogging';
import { FilterChip, TactileButton } from '@/reboot/components/TactileKit';

const ICON_COASTER_BG = '#F5F0E6';

export function FoodIconTile({
  foodId,
  name,
  size = 64,
  radius = 16,
}: {
  foodId: string | null | undefined;
  name: string;
  size?: number;
  radius?: number;
}) {
  const { palette } = useWorldTheme();
  const [failed, setFailed] = useState(false);

  const uri = foodId ? getFoodIconUri(foodId) : null;
  const canRender = uri !== null && !failed && Platform.OS === 'web';

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: ICON_COASTER_BG,
        borderWidth: 1,
        borderColor: palette.isDark ? 'rgba(255, 240, 214, 0.22)' : 'rgba(27, 25, 36, 0.08)',
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {canRender ? (
        <Image
          source={{ uri }}
          accessibilityLabel={name}
          resizeMode="cover"
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <Ionicons name="restaurant-outline" size={Math.round(size * 0.42)} color="#DF563B" />
      )}
    </View>
  );
}

/** Kept apart from the list so it can stay on screen while the list scrolls. */
export function PantrySearch({
  query,
  tight,
  onChange,
}: {
  query: string;
  tight: boolean;
  onChange: (query: string) => void;
}) {
  const { palette } = useWorldTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 12,
        backgroundColor: palette.surfaceSubtle,
      }}
    >
      <TextInput
        value={query}
        onChangeText={onChange}
        accessibilityLabel="Search pantry"
        placeholder={tight ? 'Search foods' : `Search ${FOOD_ATLAS.length} world foods`}
        placeholderTextColor={palette.inkSoft}
        style={{
          ...STUDIO_TYPE.body,
          flex: 1,
          minWidth: 0,
          minHeight: 46,
          padding: 10,
          color: palette.ink,
        }}
      />
      {query ? (
        <TactileButton
          icon="close-circle"
          accessibilityLabel="Clear food search"
          size="sm"
          tone="ghost"
          onPress={() => onChange('')}
        />
      ) : null}
    </View>
  );
}

/** The world pantry. A tap logs one serving to `course`; the pencil opens it for changes. */
export function FoodAtlasBrowser({
  course,
  query,
  textScale,
  tight,
  onQueryChange,
  onQuickPlate,
  onCustomizeDish,
}: {
  course: MealCourseId;
  query: string;
  textScale: number;
  /** Enlarged text on a narrow window: words get the room that pictures take. */
  tight: boolean;
  onQueryChange: (query: string) => void;
  onQuickPlate: (item: FoodAtlasItem) => void;
  onCustomizeDish: (item: FoodAtlasItem) => void;
}) {
  const { palette } = useWorldTheme();

  const [cuisine, setCuisine] = useState<'all' | CuisineCategory>('all');
  const [dietary, setDietary] = useState<DietaryTag | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const results = useMemo(
    () => searchFoodAtlas({ query, cuisine, dietary }),
    [query, cuisine, dietary],
  );

  const isFiltering = query.trim().length > 0 || cuisine !== 'all' || dietary !== null;
  const visibleLimit = isFiltering || showAll ? results.length : 12;
  const visibleItems = results.slice(0, visibleLimit);

  const label = { ...STUDIO_TYPE.label, color: palette.inkSoft };
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <Text style={{ ...label, flexGrow: 1, flexShrink: 1, flexBasis: 150 * textScale }}>
          {results.length
            ? `Tap to log one serving to ${mealCourseLabel(course)}. Values are estimates.`
            : 'No matching foods. Try another name or use Quick entry.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filters"
          aria-expanded={filtersOpen}
          onPress={() => setFiltersOpen((v) => !v)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: 44,
            paddingHorizontal: 8,
            gap: 5,
          }}
        >
          <Ionicons name="options-outline" size={18} color={palette.ink} />
          <Text style={{ ...STUDIO_TYPE.label, color: palette.ink }}>
            Filters
            {cuisine !== 'all' || dietary
              ? ` (${Number(cuisine !== 'all') + Number(!!dietary)})`
              : ''}
          </Text>
        </Pressable>
      </View>
      {filtersOpen ? (
        <>
          <Text style={label}>Cuisine</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {CUISINE_FILTERS.map((c) => (
              <FilterChip
                key={c.id}
                label={c.label}
                active={cuisine === c.id}
                accent={c.color}
                onPress={() => setCuisine(c.id)}
              />
            ))}
          </View>
          <Text style={label}>Diet</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {DIETARY_FILTERS.map((tag) => (
              <FilterChip
                key={tag}
                label={tag}
                active={dietary === tag}
                accent={palette.green}
                onPress={() => setDietary((v) => (v === tag ? null : tag))}
              />
            ))}
          </View>
        </>
      ) : null}
      {isFiltering ? (
        <TactileButton
          label={`Reset filters (${results.length} results)`}
          tone="surface"
          size="sm"
          onPress={() => {
            onQueryChange('');
            setCuisine('all');
            setDietary(null);
          }}
        />
      ) : null}
      <View>
        {visibleItems.map((item) => {
          return (
            <View
              key={item.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                borderTopWidth: 1,
                borderColor: palette.border,
                gap: tight ? 0 : 4,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Log ${item.name} to ${mealCourseLabel(course)}, ${item.serving}, ${item.calories} kcal`}
                onPress={() => onQuickPlate(item)}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: tight ? 4 : 8,
                  paddingVertical: 10,
                }}
              >
                {tight ? null : (
                  <FoodIconTile foodId={item.id} name={item.name} size={48} radius={13} />
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ ...STUDIO_TYPE.body, color: palette.ink, fontWeight: '800' }}>
                    {item.name}
                  </Text>
                  <Text style={label}>
                    {item.calories} kcal · {item.region}
                  </Text>
                  <Text style={label}>{item.serving}</Text>
                  <Text style={label}>{macroSummary(item)}</Text>
                </View>
                <Ionicons name="add-circle" size={26} color={palette.amber} />
              </Pressable>
              <TactileButton
                accessibilityLabel={`Customize ${item.name}`}
                icon="create-outline"
                size="sm"
                tone="ghost"
                style={{ alignSelf: 'center' }}
                onPress={() => onCustomizeDish(item)}
              />
            </View>
          );
        })}
      </View>
      {!isFiltering && results.length > 12 ? (
        <TactileButton
          label={showAll ? 'Show fewer foods' : `Browse all ${results.length} foods`}
          icon={showAll ? 'chevron-up' : 'grid-outline'}
          tone="surface"
          fullWidth
          onPress={() => setShowAll((v) => !v)}
        />
      ) : null}
    </View>
  );
}
