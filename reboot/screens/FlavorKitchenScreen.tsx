import React, { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { STUDIO_ART } from '@/reboot/assets';
import {
  FilterChip,
  GlossyProgressBar,
  KickerLabel,
  StudioHeader,
  StudioRing,
  TactileButton,
  TactileCard,
  WaterVesselWidget,
} from '@/reboot/components/TactileKit';

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

const QUICK_PANTRY: {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  mealType: MealType;
  tag: string;
  color: string;
}[] = [
  { name: 'Avocado Toast & 2 Poached Eggs', calories: 460, protein: 24, carbs: 38, fats: 22, mealType: 'breakfast', tag: 'Breakfast', color: '#F59E0B' },
  { name: 'Honey Miso Salmon Bento Bowl', calories: 640, protein: 42, carbs: 58, fats: 24, mealType: 'lunch', tag: 'Lunch', color: '#FF4F38' },
  { name: 'Greek Yogurt Berry Crunch', calories: 310, protein: 26, carbs: 34, fats: 7, mealType: 'snack', tag: 'High Protein', color: '#EC3E85' },
  { name: 'Grilled Chicken Quinoa Plate', calories: 580, protein: 48, carbs: 52, fats: 16, mealType: 'dinner', tag: 'Dinner', color: '#16C364' },
  { name: 'Iced Pistachio Matcha Latte', calories: 175, protein: 6, carbs: 22, fats: 7, mealType: 'snack', tag: 'Boost', color: '#0EA5E9' },
  { name: 'Whey Berry Recovery Shake', calories: 290, protein: 32, carbs: 28, fats: 5, mealType: 'snack', tag: 'Post-Gym', color: '#7A4BFF' },
];

const MEAL_SECTIONS: { id: MealType; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { id: 'breakfast', label: 'Breakfast', icon: 'sunny', color: '#F59E0B' },
  { id: 'lunch', label: 'Lunch', icon: 'restaurant', color: '#16C364' },
  { id: 'dinner', label: 'Dinner', icon: 'moon', color: '#7A4BFF' },
  { id: 'snack', label: 'Snacks & Drinks', icon: 'cafe', color: '#EC3E85' },
];

export function FlavorKitchenScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { playSound, triggerBurst } = useRebootFX();
  const { width } = useWindowDimensions();
  const isWide = width >= 880;

  const [logOpen, setLogOpen] = useState(false);
  const [foodName, setFoodName] = useState('');
  const [calories, setCalories] = useState('450');
  const [protein, setProtein] = useState('30');
  const [carbs, setCarbs] = useState('45');
  const [fats, setFats] = useState('15');
  const [mealType, setMealType] = useState<MealType>('lunch');

  const goalCal = Math.max(1200, data.calorieGoal?.calories || 2150);
  const goalProtein = Math.max(50, data.calorieGoal?.protein || 140);
  const goalCarbs = Math.max(50, data.calorieGoal?.carbs || 220);
  const goalFats = Math.max(20, data.calorieGoal?.fats || 70);

  const calLeft = Math.max(0, goalCal - data.caloriesToday);
  const calRatio = Math.min(1, data.caloriesToday / goalCal);

  const groupedMeals = useMemo(() => {
    const map: Record<MealType, typeof data.calorieEntries> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const entry of data.calorieEntries) {
      const k = (entry.meal_type as MealType) in map ? (entry.meal_type as MealType) : 'snack';
      map[k].push(entry);
    }
    return map;
  }, [data.calorieEntries]);

  const quickLog = async (item: (typeof QUICK_PANTRY)[number]) => {
    await data.logMeal({
      foodName: item.name,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fats: item.fats,
      mealType: item.mealType,
    });
    playSound('combo');
    triggerBurst({
      title: `Logged ${item.name}`,
      subtitle: `+${item.calories} kcal • ${item.protein}g protein`,
      xp: 15,
      color: item.color,
      celebratePip: true,
    });
  };

  const handleCustomLog = async () => {
    if (!foodName.trim()) return;
    await data.logMeal({
      foodName: foodName.trim(),
      calories: parseInt(calories, 10) || 0,
      protein: parseInt(protein, 10) || 0,
      carbs: parseInt(carbs, 10) || 0,
      fats: parseInt(fats, 10) || 0,
      mealType,
    });
    playSound('celebrate');
    triggerBurst({
      title: 'Meal added to diary!',
      subtitle: `${foodName.trim()} (${calories} kcal)`,
      xp: 15,
      color: palette.amber,
    });
    setFoodName('');
    setLogOpen(false);
  };

  const maxBarCal = Math.max(goalCal, ...data.caloriesLast7Days.map((d) => d.calories), 1);

  return (
    <View style={{ gap: 22 }}>
      <StudioHeader
        kicker="CULINARY & MACRO DIARY"
        kickerColor={palette.amber}
        title="Nutrition Kitchen"
        squiggleColor={palette.amber}
        subtitle="Nourish your energy with effortless macro clarity and playful hydration."
        rightSlot={
          <TactileButton
            label="Log Custom Meal"
            icon="add"
            tone="amber"
            size="md"
            onPress={() => setLogOpen(true)}
          />
        }
      />

      {/* CULINARY HERO STAGE: ORCHARD VISTA + CALORIE RING + MACRO BARS */}
      <TactileCard
        variant="hero"
        style={{
          overflow: 'hidden',
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'stretch',
          backgroundColor: palette.isDark ? '#1D1819' : '#FDF8EF',
        }}
      >
        {/* Full-bleed Matte Low-Poly Mediterranean Orchard Scene */}
        <View
          style={{
            width: isWide ? 290 : '100%',
            minHeight: isWide ? 228 : 190,
            overflow: 'hidden',
            backgroundColor: palette.isDark ? '#241E1C' : '#F3E5D2',
          }}
        >
          <Image source={STUDIO_ART.nutritionOrchard} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
        </View>

        <View
          style={{
            flex: 1,
            flexDirection: isWide ? 'row' : 'column',
            alignItems: 'center',
            gap: 24,
            padding: 24,
          }}
        >
          {/* Central Sculptural Calorie Ring */}
          <View style={{ alignItems: 'center', gap: 6 }}>
            <StudioRing
              size={150}
              strokeWidth={14}
              progress={calRatio}
              color={palette.coral}
              colorEnd={palette.amber}
              label={`${calLeft}`}
              sublabel="kcal left"
            />
            <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 12, color: palette.inkSoft }}>
              {data.caloriesToday} / {goalCal} kcal
            </Text>
          </View>

          {/* 3 Crisp Macro Progress Tracks */}
          <View style={{ flex: 1, width: '100%', gap: 14 }}>
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 15, color: palette.ink }}>Protein</Text>
                <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 13, color: palette.coral }}>
                  {data.proteinToday}g <Text style={{ color: palette.inkMuted }}>/ {goalProtein}g</Text>
                </Text>
              </View>
              <GlossyProgressBar ratio={data.proteinToday / goalProtein} color={palette.coral} height={11} />
            </View>

            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 15, color: palette.ink }}>Carbs</Text>
                <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 13, color: palette.amber }}>
                  {data.carbsToday}g <Text style={{ color: palette.inkMuted }}>/ {goalCarbs}g</Text>
                </Text>
              </View>
              <GlossyProgressBar ratio={data.carbsToday / goalCarbs} color={palette.amber} height={11} />
            </View>

            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 15, color: palette.ink }}>Healthy Fats</Text>
                <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 13, color: palette.blue }}>
                  {data.fatsToday}g <Text style={{ color: palette.inkMuted }}>/ {goalFats}g</Text>
                </Text>
              </View>
              <GlossyProgressBar ratio={data.fatsToday / goalFats} color={palette.blue} height={11} />
            </View>
          </View>
        </View>
      </TactileCard>

      {/* MAIN TWO-COLUMN KITCHEN */}
      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 20, alignItems: 'flex-start' }}>
        {/* LEFT: 1-TAP QUICK PANTRY + TODAY'S DIARY */}
        <View style={{ flex: isWide ? 1.4 : undefined, width: isWide ? undefined : '100%', gap: 20 }}>
          {/* 1-TAP QUICK PANTRY */}
          <TactileCard variant="raised" style={{ padding: 20, gap: 14 }}>
            <View>
              <KickerLabel color={palette.coral}>ONE-TAP PANTRY</KickerLabel>
              <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 20, color: palette.ink, marginTop: 2 }}>
                Instant Fuel Presets
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {QUICK_PANTRY.map((item) => (
                <Pressable
                  key={item.name}
                  onPress={() => void quickLog(item)}
                  style={[
                    {
                      width: isWide ? '48.2%' : '100%',
                      flexGrow: 1,
                      padding: 14,
                      borderRadius: 18,
                      backgroundColor: palette.surfaceSubtle,
                      borderWidth: 1.5,
                      borderColor: palette.border,
                      borderBottomWidth: 3.5,
                      borderBottomColor: palette.lipNeutral,
                      gap: 6,
                    },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                  ]}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, backgroundColor: `${item.color}20` }}>
                      <Text style={{ fontFamily: SANS_FONT, fontWeight: '800', fontSize: 10, color: item.color }}>
                        {item.tag}
                      </Text>
                    </View>
                    <Ionicons name="add-circle" size={20} color={item.color} />
                  </View>
                  <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 15, color: palette.ink }}>
                    {item.name}
                  </Text>
                  <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 11, color: palette.inkMuted }}>
                    {item.calories} kcal • P {item.protein}g • C {item.carbs}g • F {item.fats}g
                  </Text>
                </Pressable>
              ))}
            </View>
          </TactileCard>

          {/* TODAY'S MEAL DIARY */}
          <TactileCard variant="raised" style={{ padding: 20, gap: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <KickerLabel color={palette.amber}>TODAY’S DIARY</KickerLabel>
                <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 20, color: palette.ink, marginTop: 2 }}>
                  Logged Meals ({data.calorieEntries.length})
                </Text>
              </View>
            </View>

            {data.calorieEntries.length === 0 ? (
              <Text style={{ fontFamily: SERIF_FONT, fontStyle: 'italic', fontSize: 15, color: palette.inkMuted }}>
                Tap any tasty preset above or log a custom meal to begin today’s food journal.
              </Text>
            ) : (
              MEAL_SECTIONS.map((sec) => {
                const items = groupedMeals[sec.id];
                if (items.length === 0) return null;
                const secTotal = items.reduce((a, b) => a + b.calories, 0);
                return (
                  <View key={sec.id} style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                        <Ionicons name={sec.icon} size={15} color={sec.color} />
                        <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 15, color: palette.ink }}>
                          {sec.label}
                        </Text>
                      </View>
                      <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 12, color: sec.color }}>
                        {Math.round(secTotal)} kcal
                      </Text>
                    </View>
                    {items.map((entry) => (
                      <View
                        key={entry.id}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: 12,
                          borderRadius: 15,
                          backgroundColor: palette.surfaceSubtle,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontFamily: SANS_FONT, fontWeight: '700', fontSize: 14, color: palette.ink }}>
                            {entry.food_name}
                          </Text>
                          <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 11, color: palette.inkMuted, marginTop: 2 }}>
                            P {Math.round(entry.protein)}g • C {Math.round(entry.carbs)}g • F {Math.round(entry.fats)}g
                          </Text>
                        </View>
                        <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 14, color: palette.ink }}>
                          {Math.round(entry.calories)}
                        </Text>
                        <Pressable
                          onPress={() => {
                            playSound('tap');
                            void data.removeMeal(entry.id);
                          }}
                          style={{ padding: 6 }}
                        >
                          <Ionicons name="trash-outline" size={16} color={palette.inkMuted} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                );
              })
            )}
          </TactileCard>
        </View>

        {/* RIGHT: WATERLLAMA HYDRATION VESSEL + 7-DAY RHYTHM CHART */}
        <View style={{ flex: isWide ? 1 : undefined, width: isWide ? undefined : '100%', gap: 20 }}>
          <WaterVesselWidget
            cups={data.waterCups}
            goalCups={8}
            onAddCup={data.addWaterCup}
            onRemoveCup={data.removeWaterCup}
          />

          {/* 7-DAY CALORIE RHYTHM BAR CHART */}
          <TactileCard variant="raised" style={{ padding: 20, gap: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <KickerLabel color={palette.amber}>7-DAY RHYTHM</KickerLabel>
                <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 19, color: palette.ink, marginTop: 2 }}>
                  Daily Energy Trend
                </Text>
              </View>
              <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 11, color: palette.inkMuted }}>
                Goal {goalCal}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 136, gap: 8, paddingTop: 12 }}>
              {data.caloriesLast7Days.map((day) => {
                const hPct = day.calories > 0 ? Math.max(12, Math.round((day.calories / maxBarCal) * 100)) : 6;
                const isToday = day.dateKey === data.todayKey;
                return (
                  <View key={day.dateKey} style={{ flex: 1, alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
                    <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 10, color: palette.inkMuted }}>
                      {day.calories > 0 ? day.calories : ''}
                    </Text>
                    <View
                      style={{
                        width: '100%',
                        maxWidth: 32,
                        height: `${hPct}%`,
                        borderRadius: 10,
                        backgroundColor: isToday ? palette.coral : day.calories > 0 ? palette.amber : palette.surfaceSubtle,
                      }}
                    />
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: isToday ? '800' : '600',
                        fontSize: 11,
                        color: isToday ? palette.ink : palette.inkMuted,
                      }}
                    >
                      {day.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </TactileCard>
        </View>
      </View>

      {/* LOG CUSTOM MEAL MODAL */}
      <Modal visible={logOpen} transparent animationType="fade" onRequestClose={() => setLogOpen(false)}>
        <View style={styles.modalBackdrop}>
          <TactileCard variant="hero" style={{ width: '100%', maxWidth: 460, padding: 26, gap: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <KickerLabel color={palette.amber}>CUSTOM ENTRY</KickerLabel>
                <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 24, color: palette.ink }}>
                  Log a Meal
                </Text>
              </View>
              <Pressable onPress={() => setLogOpen(false)} style={{ padding: 6 }}>
                <Ionicons name="close" size={24} color={palette.inkSoft} />
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {MEAL_SECTIONS.map((m) => (
                <FilterChip
                  key={m.id}
                  label={m.label}
                  active={mealType === m.id}
                  accent={m.color}
                  onPress={() => setMealType(m.id)}
                />
              ))}
            </View>

            <TextInput
              value={foodName}
              onChangeText={setFoodName}
              placeholder="Meal name (e.g. Spicy Tuna Poke Bowl)"
              placeholderTextColor={palette.inkMuted}
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 15,
                color: palette.ink,
                backgroundColor: palette.surfaceSubtle,
                borderRadius: 14,
                padding: 13,
              }}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[
                { label: 'KCAL', val: calories, set: setCalories },
                { label: 'PRO (g)', val: protein, set: setProtein },
                { label: 'CARB (g)', val: carbs, set: setCarbs },
                { label: 'FAT (g)', val: fats, set: setFats },
              ].map((f) => (
                <View key={f.label} style={{ flex: 1, gap: 4 }}>
                  <KickerLabel>{f.label}</KickerLabel>
                  <TextInput
                    value={f.val}
                    onChangeText={f.set}
                    keyboardType="numeric"
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 15,
                      color: palette.ink,
                      backgroundColor: palette.surfaceSubtle,
                      borderRadius: 12,
                      padding: 10,
                      textAlign: 'center',
                    }}
                  />
                </View>
              ))}
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TactileButton label="Cancel" tone="surface" size="md" onPress={() => setLogOpen(false)} />
              <TactileButton
                label="Save Meal"
                icon="checkmark"
                tone="amber"
                size="md"
                disabled={!foodName.trim()}
                onPress={() => void handleCustomLog()}
              />
            </View>
          </TactileCard>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 13, 21, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
});
