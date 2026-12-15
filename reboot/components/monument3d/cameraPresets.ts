export type CameraPresetId = 'iso' | 'front' | 'side' | 'aerial';

export const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; theta: number; phi: number; radius: number; targetY: number }
> = {
  iso: { label: '3/4', theta: 0.66, phi: 1.08, radius: 14.2, targetY: 2.35 },
  front: { label: 'Front', theta: 0.0, phi: 1.24, radius: 13.8, targetY: 2.4 },
  side: { label: 'Side', theta: Math.PI / 2 - 0.14, phi: 1.18, radius: 14.0, targetY: 2.35 },
  aerial: { label: 'Aerial', theta: 0.78, phi: 0.72, radius: 14.6, targetY: 1.95 },
};
