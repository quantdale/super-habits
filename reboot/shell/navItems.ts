import type { Ionicons } from '@expo/vector-icons';
import type { AppDestination } from '@/core/providers/navigationContext';

export type NavItem = {
  id: AppDestination;
  label: string;
  shortLabel: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconOutline: keyof typeof Ionicons.glyphMap;
  accentKey: 'coral' | 'green' | 'blue' | 'violet' | 'amber' | 'pink';
};

export const STUDIO_NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Today',
    shortLabel: 'Today',
    icon: 'sunny',
    iconOutline: 'sunny-outline',
    accentKey: 'coral',
  },
  {
    id: 'habits',
    label: 'Habits',
    shortLabel: 'Habits',
    icon: 'leaf',
    iconOutline: 'leaf-outline',
    accentKey: 'green',
  },
  {
    id: 'todos',
    label: 'Tasks',
    shortLabel: 'Tasks',
    icon: 'checkbox',
    iconOutline: 'checkbox-outline',
    accentKey: 'blue',
  },
  {
    id: 'pomodoro',
    label: 'Focus',
    shortLabel: 'Focus',
    icon: 'timer',
    iconOutline: 'timer-outline',
    accentKey: 'violet',
  },
  {
    id: 'workout',
    label: 'Workout',
    shortLabel: 'Gym',
    icon: 'barbell',
    iconOutline: 'barbell-outline',
    accentKey: 'coral',
  },
  {
    id: 'calories',
    label: 'Nutrition',
    shortLabel: 'Food',
    icon: 'restaurant',
    iconOutline: 'restaurant-outline',
    accentKey: 'amber',
  },
  {
    id: 'momentum',
    label: 'Passport',
    shortLabel: 'Streaks',
    icon: 'trophy',
    iconOutline: 'trophy-outline',
    accentKey: 'pink',
  },
];
