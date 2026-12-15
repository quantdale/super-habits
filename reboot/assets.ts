import type { ImageSourcePropType } from 'react-native';

/**
 * Super Habits V4 — Matte Low-Poly Architectural & Papercraft Visual Suite
 * Cohesive flat-shaded polygonal dioramas statically bundled for web + native.
 */

export const STUDIO_ART = {
  // Four world-matched atmospheric hero vistas (Today sanctuary)
  heroValleyDay: require('../assets/v4/hero_valley_day.jpg') as ImageSourcePropType,
  heroValleyNight: require('../assets/v4/hero_valley_night.jpg') as ImageSourcePropType,
  heroValleyMoss: require('../assets/v4/hero_valley_moss.jpg') as ImageSourcePropType,
  heroValleyCanyon: require('../assets/v4/hero_valley_canyon.jpg') as ImageSourcePropType,

  // Companion Pip — matte folded-paper low-poly sprout spirit (day & twilight)
  companionPip: require('../assets/v4/companion_pip.jpg') as ImageSourcePropType,
  companionPipNight: require('../assets/v4/companion_pip_twilight.jpg') as ImageSourcePropType,

  // Six bespoke matte low-poly architectural studio worlds
  habitsGrove: require('../assets/v4/scene_habits_grove.jpg') as ImageSourcePropType,
  tasksAtelier: require('../assets/v4/scene_tasks_atelier.jpg') as ImageSourcePropType,
  focusObservatory: require('../assets/v4/scene_focus_observatory.jpg') as ImageSourcePropType,
  workoutSummit: require('../assets/v4/scene_workout_summit.jpg') as ImageSourcePropType,
  nutritionOrchard: require('../assets/v4/scene_nutrition_orchard.jpg') as ImageSourcePropType,
  passportMonument: require('../assets/v4/scene_passport_monument.jpg') as ImageSourcePropType,

  // Compatibility aliases
  heroSanctuaryDay: require('../assets/v4/hero_valley_day.jpg') as ImageSourcePropType,
  heroSanctuaryNight: require('../assets/v4/hero_valley_night.jpg') as ImageSourcePropType,
  gardenTerrarium: require('../assets/v4/scene_habits_grove.jpg') as ImageSourcePropType,
  tasksDesk: require('../assets/v4/scene_tasks_atelier.jpg') as ImageSourcePropType,
  focusChronometer: require('../assets/v4/scene_focus_observatory.jpg') as ImageSourcePropType,
  workoutTotem: require('../assets/v4/scene_workout_summit.jpg') as ImageSourcePropType,
  nutritionBento: require('../assets/v4/scene_nutrition_orchard.jpg') as ImageSourcePropType,
  trophyCrest: require('../assets/v4/scene_passport_monument.jpg') as ImageSourcePropType,
} as const;
