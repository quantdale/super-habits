export type ExerciseAngleId = 'three_quarter' | 'side' | 'front' | 'rear';

export const EXERCISE_CAMERA_ANGLES: Record<
  ExerciseAngleId,
  { label: string; theta: number; phi: number; radiusMul: number }
> = {
  three_quarter: { label: '3/4 View', theta: 0.72, phi: 1.24, radiusMul: 1.0 },
  side: { label: 'Side', theta: Math.PI / 2 - 0.14, phi: 1.34, radiusMul: 1.05 },
  front: { label: 'Front', theta: 0.0, phi: 1.32, radiusMul: 1.02 },
  rear: { label: 'Rear', theta: Math.PI - 0.28, phi: 1.28, radiusMul: 1.05 },
};
