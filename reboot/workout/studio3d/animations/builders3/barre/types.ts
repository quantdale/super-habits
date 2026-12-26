import type { HeldEquipKind } from '@/reboot/workout/studio3d/animations/builders/common';

export type BarreDanceTaiChiKind =
  // Ballet & Barre Conditioning (14)
  | 'barre_first_plie'
  | 'barre_second_plie'
  | 'barre_releve_pulse'
  | 'barre_tendu_degage'
  | 'barre_rond_de_jambe'
  | 'barre_attitude_lift'
  | 'barre_arabesque_pulse'
  | 'barre_passe_retire'
  | 'barre_grand_battement'
  | 'barre_pretzel_seat'
  | 'barre_foldover_glute'
  | 'barre_port_de_bras'
  | 'floor_barre_turnout'
  | 'dance_grapevine_step'
  // Tai Chi (Taijiquan), Qigong & Somatic Flow (12)
  | 'taichi_commencing'
  | 'taichi_parting_wild_horse'
  | 'taichi_white_crane'
  | 'taichi_brush_knee'
  | 'taichi_wave_hands_clouds'
  | 'taichi_ward_off_push'
  | 'taichi_single_whip'
  | 'taichi_golden_rooster'
  | 'taichi_snake_creeps_down'
  | 'qigong_hold_heavens'
  | 'qigong_draw_bow'
  | 'qigong_zhan_zhuang';

/** Optional pose sub-style for authentic differentiation of distinct barre, yoga-floor, and Qigong forms. */
export type BarreDanceTaiChiSubStyle =
  | 'default'
  | 'derriere'
  | 'en_dedans'
  | 'wall_dog'
  | 'bananasana'
  | 'supta_b'
  | 'goddess'
  | 'sage_twist'
  | 'five_star'
  | 'prayer_frame'
  | 'separate_heaven_earth'
  | 'releve_diamond'
  | 'hamstring_curl_stamp'
  | 'moon_salutation_wave';

export type BarreDanceTaiChiSpec = {
  kind: BarreDanceTaiChiKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  useBarre?: boolean;
  variant?: number;
  subStyle?: BarreDanceTaiChiSubStyle;
};
