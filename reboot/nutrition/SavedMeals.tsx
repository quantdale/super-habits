import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TactileButton } from '@/reboot/components/TactileKit';
import { FoodIconTile } from '@/reboot/nutrition/FoodAtlasCard';
import { matchFoodIconForMealName } from '@/reboot/nutrition/foodAtlas';
import { grams, macroSummary, mealCourseLabel } from '@/reboot/nutrition/mealLogging';
import { loadRepeatMeals, type RepeatMeal } from '@/reboot/store/repeatMeals';
import { STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';

export function SavedMeals({
  todayKey,
  tight,
  onChoose,
}: {
  todayKey: string;
  /** Enlarged text on a narrow window: words get the room that pictures take. */
  tight: boolean;
  onChoose: (meal: RepeatMeal) => void;
}) {
  const { palette } = useWorldTheme();
  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(10);
  const [result, setResult] = useState<{
    query: string;
    groups: Awaited<ReturnType<typeof loadRepeatMeals>> | null;
  }>();

  useEffect(() => {
    let cancelled = false;
    void loadRepeatMeals(todayKey, query.trim()).then(
      (groups) => {
        if (!cancelled) setResult({ query, groups });
      },
      () => {
        if (!cancelled) setResult({ query, groups: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt, query, todayKey]);

  const label = { ...STUDIO_TYPE.label, color: palette.inkSoft };

  // Results for the previous search stay in place while the next one loads.
  let body: React.ReactNode;
  if (!result) {
    body = <Text style={label}>Loading meals…</Text>;
  } else if (!result.groups) {
    body = (
      <View style={{ gap: 8 }}>
        <Text accessibilityRole="alert" style={label}>
          Couldn’t load recent and saved meals.
        </Text>
        <TactileButton
          label="Retry"
          tone="surface"
          onPress={() => {
            setResult(undefined);
            setAttempt((v) => v + 1);
          }}
        />
      </View>
    );
  } else if (result.groups.every((group) => !group.meals.length)) {
    body = (
      <Text style={label}>
        {result.query.trim() ? 'No matching meals.' : 'Meals you log appear here for next time.'}
      </Text>
    );
  } else {
    body = (
      <>
        {result.groups.map(({ title, meals }) =>
          meals.length ? (
            <View key={title}>
              <Text accessibilityRole="header" style={label}>
                {title}
              </Text>
              {meals.slice(0, limit).map((meal) => {
                const details = `${meal.calories.toLocaleString()} kcal · ${macroSummary(meal)}${
                  meal.fiber ? ` · ${grams('Fiber', meal.fiber)}` : ''
                }`;
                return (
                  <Pressable
                    key={meal.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Review ${meal.food_name}, ${mealCourseLabel(
                      meal.meal_type,
                    )}, ${details}`}
                    onPress={() => onChoose(meal)}
                    style={[
                      {
                        minHeight: 56,
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: 8,
                        gap: 10,
                        borderBottomWidth: 1,
                        borderColor: palette.border,
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    {tight ? null : (
                      <FoodIconTile
                        foodId={matchFoodIconForMealName(meal.food_name)?.id}
                        name={meal.food_name}
                        size={40}
                        radius={11}
                      />
                    )}
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ ...STUDIO_TYPE.body, fontWeight: '800', color: palette.ink }}>
                        {meal.food_name}
                      </Text>
                      <Text style={label}>{details}</Text>
                    </View>
                    <Ionicons name="chevron-forward" color={palette.inkSoft} size={18} />
                  </Pressable>
                );
              })}
            </View>
          ) : null,
        )}
        {result.groups.some((group) => group.meals.length > limit) ? (
          <TactileButton
            label="Show more meals"
            tone="surface"
            onPress={() => setLimit((v) => v + 10)}
          />
        ) : null}
      </>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <TextInput
        accessibilityLabel="Search recent and saved meals"
        placeholder={tight ? 'Search meals' : 'Search recent and saved meals'}
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setLimit(10);
        }}
        placeholderTextColor={palette.inkSoft}
        style={{
          ...STUDIO_TYPE.body,
          minHeight: 46,
          padding: 10,
          borderRadius: 12,
          color: palette.ink,
          backgroundColor: palette.surfaceSubtle,
        }}
      />
      {body}
    </View>
  );
}
