import type { ImageSourcePropType } from 'react-native';

export const WORLD_ART = {
  heroSanctuary: require('@/assets/worlds/hero_sanctuary.jpg') as ImageSourcePropType,
  mascotPip: require('@/assets/worlds/mascot_pip.jpg') as ImageSourcePropType,
  pipCelebrating: require('@/assets/worlds/pip_celebrating.jpg') as ImageSourcePropType,
  worldHabits: require('@/assets/worlds/world_habits.jpg') as ImageSourcePropType,
  worldTodos: require('@/assets/worlds/world_todos.jpg') as ImageSourcePropType,
  worldFocus: require('@/assets/worlds/world_focus.jpg') as ImageSourcePropType,
  worldWorkout: require('@/assets/worlds/world_workout.jpg') as ImageSourcePropType,
  worldNutrition: require('@/assets/worlds/world_nutrition.jpg') as ImageSourcePropType,
  worldTrophy: require('@/assets/worlds/world_trophy.jpg') as ImageSourcePropType,
  badgeStreak: require('@/assets/worlds/badge_streak.jpg') as ImageSourcePropType,
  badgeZen: require('@/assets/worlds/badge_zen.jpg') as ImageSourcePropType,
  badgeSpark: require('@/assets/worlds/badge_spark.jpg') as ImageSourcePropType,
  islandMapDiorama: require('@/assets/worlds/island_map_diorama.jpg') as ImageSourcePropType,
  stickerPassportCrest: require('@/assets/worlds/sticker_passport_crest.jpg') as ImageSourcePropType,
} as const;
