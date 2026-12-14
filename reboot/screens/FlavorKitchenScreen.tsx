import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { WORLD_ART } from '@/reboot/assets';
import {
  ChipPill,
  ClayButton,
  ClayCard,
  RingGauge,
  SectionHeader,
  WorldHeroBanner,
} from '@/reboot/components/ClayPrimitives';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, useWorldTheme } from '@/reboot/theme';

type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

const QUICK_PLATES: {
  foodName: string;
  emoji: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  mealType: MealSlot;
  color: string;
}[] = [
  { foodName: 'Avocado Sourdough Toast', emoji: '🥑', calories: 390, protein: 16, carbs: 36, fats: 21, mealType: 'breakfast', color: '#00C288' },
  { foodName: 'Berry Protein Smoothie Bowl', emoji: '🍓', calories: 420, protein: 32, carbs: 52, fats: 9, mealType: 'breakfast', color: '#FF4582' },
  { foodName: 'Honey Miso Salmon Bento', emoji: '🍱', calories: 620, protein: 42, carbs: 56, fats: 22, mealType: 'lunch', color: '#FF613C' },
  { foodName: 'Grilled Chicken Citrus Wrap', emoji: '🌯', calories: 490, protein: 38, carbs: 46, fats: 16, mealType: 'lunch', color: '#FFB700' },
  { foodName: 'Iced Matcha Oat Latte', emoji: '🍵', calories: 165, protein: 5, carbs: 22, fats: 6, mealType: 'snack', color: '#1BBF76' },
  { foodName: 'Warm Teriyaki Tofu Bowl', emoji: '🍜', calories: 540, protein: 28, carbs: 64, fats: 18, mealType: 'dinner', color: '#8B5CF6' },
];

export function FlavorKitchenScreen() {
  const { palette } = useWorldTheme();
  const { triggerBurst, playSound } = useRebootFX();
  const data = useRebootData();
  const { width } = useWindowDimensions();
  const isWide = width >= 920;

  const [foodName, setFoodName] = useState('');
  const [kcalText, setKcalText] = useState('');
  const [proteinText, setProteinText] = useState('');
  const [carbsText, setCarbsText] = useState('');
  const [fatsText, setFatsText] = useState('');
  const [mealSlot, setMealSlot] = useState<MealSlot>('lunch');

  const target = Math.max(1200, Number(data.calorieGoal?.calories) || 2150);
  const progress = Math.min(1, data.caloriesToday / target);
  const remaining = Math.max(0, target - data.caloriesToday);

  const handleQuickLog = async (plate: (typeof QUICK_PLATES)[number]) => {
    await data.logMeal({
      foodName: plate.foodName,
      calories: plate.calories,
      protein: plate.protein,
      carbs: plate.carbs,
      fats: plate.fats,
      mealType: plate.mealType,
    });
    triggerBurst({
      title: `Plated ${plate.emoji} ${plate.foodName}`,
      subtitle: `+${plate.calories} kcal · ${plate.protein}g protein`,
      xp: 15,
      color: plate.color,
    });
  };

  const handleCustomLog = async () => {
    const kcal = Number(kcalText) || 0;
    if (!foodName.trim() || kcal <= 0) return;
    const p = Number(proteinText) || Math.round((kcal * 0.25) / 4);
    const c = Number(carbsText) || Math.round((kcal * 0.45) / 4);
    const f = Number(fatsText) || Math.round((kcal * 0.3) / 9);
    const name = foodName.trim();
    setFoodName('');
    setKcalText('');
    setProteinText('');
    setCarbsText('');
    setFatsText('');
    await data.logMeal({
      foodName: name,
      calories: kcal,
      protein: p,
      carbs: c,
      fats: f,
      mealType: mealSlot,
    });
    triggerBurst({
      title: 'Dish Logged! 🍽️',
      subtitle: `${name} · ${kcal} kcal`,
      xp: 15,
      color: palette.gold,
    });
  };

  const macros = [
    { label: 'Protein', value: data.proteinToday, goal: 140, color: palette.coral },
    { label: 'Carbs', value: data.carbsToday, goal: 220, color: palette.gold },
    { label: 'Fats', value: data.fatsToday, goal: 70, color: palette.violet },
  ];

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: isWide ? 28 : 16,
        paddingTop: 12,
        paddingBottom: 132,
        maxWidth: 1240,
        width: '100%',
        alignSelf: 'center',
        gap: 20,
      }}
    >
      <WorldHeroBanner
        image={WORLD_ART.worldNutrition}
        eyebrow="🥑 FLAVOR KITCHEN"
        title="Fuel your day with colorful plates."
        subtitle={`${data.caloriesToday} / ${target} kcal today · ${remaining} kcal left in your daily bowl`}
        accentColor={palette.gold}
      />

      {/* JUICY FUEL RING + MACRO GAUGES */}
      <ClayCard
        style={{
          padding: 22,
          flexDirection: isWide ? 'row' : 'column',
          alignItems: isWide ? 'center' : 'stretch',
          gap: 24,
        }}
      >
        <View style={{ alignItems: 'center', gap: 10 }}>
          <RingGauge
            progress={progress}
            size={140}
            strokeWidth={14}
            color={palette.gold}
            centerTop={`${data.caloriesToday}`}
            centerBottom={`of ${target} kcal`}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ClayButton
              label="−100"
              size="sm"
              color={palette.surfaceAlt}
              shadowColor={palette.surfaceBevel}
              textColor={palette.ink}
              onPress={() => void data.updateCalorieTarget(target - 100)}
            />
            <Text style={{ fontSize: 12, fontWeight: '900', color: palette.inkMuted }}>GOAL</Text>
            <ClayButton
              label="+100"
              size="sm"
              color={palette.surfaceAlt}
              shadowColor={palette.surfaceBevel}
              textColor={palette.ink}
              onPress={() => void data.updateCalorieTarget(target + 100)}
            />
          </View>
        </View>

        <View style={{ flex: 1, gap: 14 }}>
          <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 22, fontWeight: '700', color: palette.ink }}>
            Macro Balance
          </Text>
          {macros.map((m) => {
            const pct = Math.min(1, m.value / m.goal);
            return (
              <View key={m.label} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: palette.ink }}>{m.label}</Text>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: m.color }}>
                    {m.value}g <Text style={{ color: palette.inkMuted }}>/ {m.goal}g</Text>
                  </Text>
                </View>
                <View
                  style={{
                    height: 14,
                    borderRadius: 999,
                    backgroundColor: palette.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      width: `${Math.round(pct * 100)}%`,
                      height: '100%',
                      borderRadius: 999,
                      backgroundColor: m.color,
                    }}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </ClayCard>

      {/* 1-TAP DELICIOUS QUICK PLATES */}
      <View>
        <SectionHeader
          title="1-Tap Quick Plates"
          subtitle="Tap any dish to plate it straight into today’s log"
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {QUICK_PLATES.map((plate) => (
            <ClayCard
              key={plate.foodName}
              accentColor={plate.color}
              onPress={() => void handleQuickLog(plate)}
              style={{
                width: isWide ? '31.8%' : '47.5%',
                minWidth: 155,
                flexGrow: 1,
                padding: 16,
                gap: 8,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 30 }}>{plate.emoji}</Text>
                <View
                  style={{
                    backgroundColor: `${plate.color}22`,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: plate.color }}>
                    +{plate.calories} kcal
                  </Text>
                </View>
              </View>
              <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 17, fontWeight: '700', color: palette.ink }}>
                {plate.foodName}
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '800', color: palette.inkMuted }}>
                P {plate.protein}g · C {plate.carbs}g · F {plate.fats}g
              </Text>
            </ClayCard>
          ))}
        </View>
      </View>

      {/* CUSTOM DISH COMPOSER + TODAY'S MENU */}
      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 18 }}>
        <ClayCard style={{ flex: 1, padding: 20, gap: 12 }}>
          <SectionHeader title="Log Custom Dish" subtitle="Quick macros or just calories" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(['breakfast', 'lunch', 'dinner', 'snack'] as MealSlot[]).map((slot) => (
              <ChipPill
                key={slot}
                label={slot}
                active={mealSlot === slot}
                color={palette.gold}
                onPress={() => setMealSlot(slot)}
              />
            ))}
          </View>
          <TextInput
            value={foodName}
            onChangeText={setFoodName}
            placeholder="Dish name (e.g. Spicy Mango Poke Bowl)"
            placeholderTextColor={palette.inkMuted}
            style={{
              backgroundColor: palette.surfaceAlt,
              borderRadius: 16,
              padding: 14,
              fontSize: 15,
              fontWeight: '700',
              color: palette.ink,
            }}
          />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={kcalText}
              onChangeText={setKcalText}
              keyboardType="numeric"
              placeholder="Kcal *"
              placeholderTextColor={palette.inkMuted}
              style={{
                flex: 1,
                backgroundColor: palette.surfaceAlt,
                borderRadius: 14,
                padding: 12,
                fontSize: 14,
                fontWeight: '800',
                color: palette.ink,
              }}
            />
            <TextInput
              value={proteinText}
              onChangeText={setProteinText}
              keyboardType="numeric"
              placeholder="Prot g"
              placeholderTextColor={palette.inkMuted}
              style={{
                flex: 1,
                backgroundColor: palette.surfaceAlt,
                borderRadius: 14,
                padding: 12,
                fontSize: 14,
                fontWeight: '800',
                color: palette.ink,
              }}
            />
            <TextInput
              value={carbsText}
              onChangeText={setCarbsText}
              keyboardType="numeric"
              placeholder="Carbs g"
              placeholderTextColor={palette.inkMuted}
              style={{
                flex: 1,
                backgroundColor: palette.surfaceAlt,
                borderRadius: 14,
                padding: 12,
                fontSize: 14,
                fontWeight: '800',
                color: palette.ink,
              }}
            />
            <TextInput
              value={fatsText}
              onChangeText={setFatsText}
              keyboardType="numeric"
              placeholder="Fat g"
              placeholderTextColor={palette.inkMuted}
              style={{
                flex: 1,
                backgroundColor: palette.surfaceAlt,
                borderRadius: 14,
                padding: 12,
                fontSize: 14,
                fontWeight: '800',
                color: palette.ink,
              }}
            />
          </View>
          <ClayButton
            label="Add to Today’s Plate"
            icon="restaurant"
            color={palette.gold}
            shadowColor={palette.goldDark}
            disabled={!foodName.trim() || !Number(kcalText)}
            onPress={() => void handleCustomLog()}
          />
        </ClayCard>

        <ClayCard style={{ flex: 1, padding: 20, gap: 12 }}>
          <SectionHeader
            title="Today’s Tasting Menu"
            subtitle={`${data.calorieEntries.length} dishes logged`}
          />
          {data.calorieEntries.length === 0 ? (
            <Text style={{ fontSize: 14, fontWeight: '700', color: palette.inkMuted }}>
              Tap any delicious Quick Plate above to start today’s menu!
            </Text>
          ) : (
            <View style={{ gap: 10 }}>
              {data.calorieEntries.map((entry) => (
                <View
                  key={entry.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 12,
                    borderRadius: 18,
                    backgroundColor: palette.surfaceAlt,
                    gap: 10,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: palette.ink }} numberOfLines={1}>
                      {entry.food_name}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: palette.inkMuted }}>
                      {entry.meal_type} · P {Math.round(entry.protein)}g · C {Math.round(entry.carbs)}g · F {Math.round(entry.fats)}g
                    </Text>
                  </View>
                  <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 16, fontWeight: '700', color: palette.goldDark }}>
                    {Math.round(entry.calories)} kcal
                  </Text>
                  <Pressable
                    onPress={async () => {
                      playSound('tap');
                      await data.removeMeal(entry.id);
                    }}
                    style={{ padding: 4, opacity: 0.55 }}
                  >
                    <MaterialIcons name="close" size={18} color={palette.inkMuted} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </ClayCard>
      </View>
    </ScrollView>
  );
}
