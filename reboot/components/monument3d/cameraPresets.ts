export type CameraPresetId = 'iso' | 'front' | 'side' | 'aerial';

export const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; theta: number; phi: number; radius: number; targetY: number }
> = {
  iso: { label: '3/4', theta: 0.66, phi: 1.08, radius: 12.4, targetY: 2.05 },
  front: { label: 'Front', theta: 0.0, phi: 1.24, radius: 12.0, targetY: 2.1 },
  side: { label: 'Side', theta: Math.PI / 2 - 0.14, phi: 1.18, radius: 12.2, targetY: 2.05 },
  aerial: { label: 'Aerial', theta: 0.78, phi: 0.72, radius: 13.0, targetY: 1.65 },
};
