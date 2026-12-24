import type { Ionicons } from '@expo/vector-icons';
import type { AppDestination } from '@/core/providers/navigationContext';

export type NavItem = {
  id: AppDestination;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconOutline: keyof typeof Ionicons.glyphMap;
};

export const STUDIO_NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Today',
    icon: 'sunny',
    iconOutline: 'sunny-outline',
  },
  {
    id: 'habits',
    label: 'Habits',
    icon: 'leaf',
    iconOutline: 'leaf-outline',
  },
  {
    id: 'todos',
    label: 'Tasks',
    icon: 'checkbox',
    iconOutline: 'checkbox-outline',
  },
  {
    id: 'pomodoro',
    label: 'Focus',
    icon: 'timer',
    iconOutline: 'timer-outline',
  },
  {
    id: 'workout',
    label: 'Workout',
    icon: 'barbell',
    iconOutline: 'barbell-outline',
  },
  {
    id: 'calories',
    label: 'Nutrition',
    icon: 'restaurant',
    iconOutline: 'restaurant-outline',
  },
  {
    id: 'momentum',
    label: 'Passport',
    icon: 'trophy',
    iconOutline: 'trophy-outline',
  },
];
