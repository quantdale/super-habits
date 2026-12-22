import type { Ionicons } from '@expo/vector-icons';
import type { AppDestination } from '@/core/providers/navigationContext';

export type NavItem = {
  id: AppDestination;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconOutline: keyof typeof Ionicons.glyphMap;
  accentKey: 'coral' | 'green' | 'blue' | 'violet' | 'amber' | 'pink';
};

export const STUDIO_NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Today',
    icon: 'sunny',
    iconOutline: 'sunny-outline',
    accentKey: 'coral',
  },
  {
    id: 'habits',
    label: 'Habits',
    icon: 'leaf',
    iconOutline: 'leaf-outline',
    accentKey: 'green',
  },
  {
    id: 'todos',
    label: 'Tasks',
    icon: 'checkbox',
    iconOutline: 'checkbox-outline',
    accentKey: 'blue',
  },
  {
    id: 'pomodoro',
    label: 'Focus',
    icon: 'timer',
    iconOutline: 'timer-outline',
    accentKey: 'violet',
  },
  {
    id: 'workout',
    label: 'Workout',
    icon: 'barbell',
    iconOutline: 'barbell-outline',
    accentKey: 'coral',
  },
  {
    id: 'calories',
    label: 'Nutrition',
    icon: 'restaurant',
    iconOutline: 'restaurant-outline',
    accentKey: 'amber',
  },
  {
    id: 'momentum',
    label: 'Passport',
    icon: 'trophy',
    iconOutline: 'trophy-outline',
    accentKey: 'pink',
  },
];
