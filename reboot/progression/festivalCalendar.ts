/**
 * Pure TypeScript World Festival Calendar (22 global cultural & seasonal festivals).
 *
 * Zero database, zero React, zero Intl-calendar runtime dependencies so results
 * are 100% deterministic across iOS/Android Hermes and web browsers.
 *
 * - 2020–2036 uses an authoritative cross-verified date table for all movable
 *   lunisolar, solar-equinox, Hebrew, Islamic, and Easter festivals (including
 *   Hanukkah Dec→Jan spans and Eid al-Fitr's double occurrence in 2033).
 * - Years outside 2020–2036 (1900–2199) fall back to pure-TS astronomical and
 *   calendrical algorithms (Meeus/Jones/Butcher Easter, Meeus vernal equinox +
 *   Tehran solar-noon Nowruz, Reingold-Dershowitz Hebrew arithmetic, Tabular
 *   Islamic calendar, and Meeus lunation + solar longitude for East/South Asian
 *   lunisolar festivals).
 */

export type FestivalId =
  | 'fest_new_years_day'
  | 'fest_valentines_day'
  | 'fest_st_patricks_day'
  | 'fest_earth_day'
  | 'fest_halloween'
  | 'fest_christmas_day'
  | 'fest_new_years_eve'
  | 'fest_lunar_new_year'
  | 'fest_lantern_festival'
  | 'fest_holi'
  | 'fest_nowruz'
  | 'fest_easter'
  | 'fest_eid_al_fitr'
  | 'fest_eid_al_adha'
  | 'fest_songkran'
  | 'fest_vesak'
  | 'fest_dragon_boat'
  | 'fest_mid_autumn'
  | 'fest_diwali'
  | 'fest_dia_de_los_muertos'
  | 'fest_hanukkah'
  | 'fest_thanksgiving';

export const ALL_FESTIVAL_IDS: readonly FestivalId[] = [
  'fest_new_years_day',
  'fest_valentines_day',
  'fest_st_patricks_day',
  'fest_earth_day',
  'fest_halloween',
  'fest_christmas_day',
  'fest_new_years_eve',
  'fest_lunar_new_year',
  'fest_lantern_festival',
  'fest_holi',
  'fest_nowruz',
  'fest_easter',
  'fest_eid_al_fitr',
  'fest_eid_al_adha',
  'fest_songkran',
  'fest_vesak',
  'fest_dragon_boat',
  'fest_mid_autumn',
  'fest_diwali',
  'fest_dia_de_los_muertos',
  'fest_hanukkah',
  'fest_thanksgiving',
] as const;

export type FestivalOccurrence = {
  festivalId: FestivalId;
  /** Gregorian year of the occurrence's start/anchor date. */
  year: number;
  /** Inclusive window start (`YYYY-MM-DD`). */
  startDate: string;
  /** Inclusive window end (`YYYY-MM-DD`). */
  endDate: string;
  /** Canonical peak/primary celebration day (`YYYY-MM-DD`). */
  peakDate: string;
  /** Total days in the inclusive celebration window. */
  totalDays: number;
  /** Optional sundown eve date (e.g. 24 Kislev evening for Hanukkah). */
  eveDate?: string;
};

export type ActiveFestivalMatch = {
  festivalId: FestivalId;
  occurrence: FestivalOccurrence;
  /** 1-based day index within the celebration window (`1..totalDays`). */
  dayIndex: number;
  totalDays: number;
  isPeakDay: boolean;
};

export type UpcomingFestival = {
  festivalId: FestivalId;
  startDate: string;
  peakDate: string;
  daysUntil: number;
};

/* ============================================================================
 * PURE GREGORIAN DATE & JULIAN DAY ARITHMETIC (TZ-INDEPENDENT)
 * ============================================================================ */

const MS_PER_DAY = 86_400_000;
const DEG_TO_RAD = Math.PI / 180;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function pad4(n: number): string {
  return String(n).padStart(4, '0');
}

function formatDateKey(year: number, month: number, day: number): string {
  return `${pad4(year)}-${pad2(month)}-${pad2(day)}`;
}

function parseDateKeyParts(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/** Gregorian date -> integer Julian Day Number (noon-anchored convention). */
function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/** Integer Julian Day Number -> Gregorian `YYYY-MM-DD`. */
function jdnToGregorianDateKey(jdn: number): string {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return formatDateKey(year, month, day);
}

function dateKeyToJdn(dateKey: string): number {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return 0;
  return gregorianToJdn(parts.year, parts.month, parts.day);
}

function addCalendarDays(dateKey: string, deltaDays: number): string {
  return jdnToGregorianDateKey(dateKeyToJdn(dateKey) + deltaDays);
}

function diffCalendarDays(fromKey: string, toKey: string): number {
  return dateKeyToJdn(toKey) - dateKeyToJdn(fromKey);
}

/** Fractional Julian Day (UT) shifted by a fixed UTC offset in hours -> local `YYYY-MM-DD`. */
function jdToDateKeyAtOffset(jdUt: number, tzOffsetHours: number): string {
  const localJd = jdUt + tzOffsetHours / 24 + 0.5;
  return jdnToGregorianDateKey(Math.floor(localJd));
}

function jdToLocalHourAtOffset(jdUt: number, tzOffsetHours: number): number {
  const localJd = jdUt + tzOffsetHours / 24 + 0.5;
  const frac = localJd - Math.floor(localJd);
  return frac * 24;
}

/* ============================================================================
 * CULTURAL NOTES FOR ALL 22 FESTIVALS
 * ============================================================================ */

const FESTIVAL_CULTURAL_NOTES: Record<FestivalId, string> = {
  fest_new_years_day:
    'Marks the first morning of the Gregorian calendar year—celebrated worldwide with first-sunrise visits, temple bells, and quiet fresh-start intentions.',
  fest_valentines_day:
    'A mid-February celebration of affection, devotion, and handwritten notes, originating in late-medieval European courtly traditions.',
  fest_st_patricks_day:
    'Honors Irish heritage, music, and spring renewal each March 17, echoing the emerald hills of Tara and centuries of Celtic craft.',
  fest_earth_day:
    'Observed globally since April 22, 1970 to celebrate planetary stewardship, forest canopies, and ecological restoration.',
  fest_halloween:
    'Rooted in the ancient Celtic Samhain harvest threshold on October 31, lit by carved lanterns against the turning of autumn into winter.',
  fest_christmas_day:
    'A three-day midwinter gathering (Dec 24–26, peaking Dec 25) of evergreen boughs, candlelight, carols, and warm generosity.',
  fest_new_years_eve:
    'The final night of the calendar year on December 31—celebrated with harbour chimes, reflections, and midnight countdowns across every time zone.',
  fest_lunar_new_year:
    'Begins on the first new moon of the East Asian lunisolar calendar (Jan 21–Feb 20), ushering in spring with red lanterns, family reunions, and renewal.',
  fest_lantern_festival:
    'Falls on the first full moon of the lunar year (Day 15, 14 days after Lunar New Year), illuminating rivers and courtyards with glowing lanterns.',
  fest_holi:
    'The Hindu festival of spring and color (Phalguna Purnima): Holika Dahan bonfires on the eve lead into vibrant Rangwali Holi powders the next morning.',
  fest_nowruz:
    'The Persian and Central Asian New Year anchored to the exact astronomical vernal equinox (1 Farvardin, Tehran solar-noon rule), celebrating light overcoming winter.',
  fest_easter:
    'Western Gregorian Easter spans Good Friday through Easter Monday (peaking Easter Sunday), celebrating spring renewal. Eastern Orthodox churches often observe Pascha on a later date via the Julian calendar.',
  fest_eid_al_fitr:
    'The three-day Festival of Breaking the Fast on 1–3 Shawwal marking the end of Ramadan; because the lunar Hijri year is ~11 days shorter than the solar year, it can occur twice in one Gregorian year (e.g. Jan 3 & Dec 23, 2033). Dates may vary by ±1 day with local crescent sighting.',
  fest_eid_al_adha:
    'The four-day Festival of Sacrifice beginning on 10 Dhu al-Hijjah at the culmination of the Hajj pilgrimage, centered on charity, gratitude, and shared meals. Dates may vary by ±1 day with local crescent sighting.',
  fest_songkran:
    'Traditional Thai and Southeast Asian solar New Year (April 13–15), welcoming the hottest season with blessed water pouring, jasmine garlands, and temple visits.',
  fest_vesak:
    'Observed on the Vaishakha full moon (typically May) across Buddhist traditions worldwide to honor the birth, enlightenment, and passing of the Buddha.',
  fest_dragon_boat:
    'Duanwu Festival on the 5th day of the 5th lunar month—commemorated with synchronized dragon-boat races, mugwort bundles, and bamboo-wrapped zongzi.',
  fest_mid_autumn:
    'Celebrated under the brightest harvest full moon on the 15th day of the 8th lunar month with mooncakes, osmanthus tea, and glowing paper lanterns.',
  fest_diwali:
    'The five-day Hindu, Jain, and Sikh Festival of Lights centered on Kartika Amavasya (Lakshmi Puja), filling homes and waterways with rows of clay diyas.',
  fest_dia_de_los_muertos:
    'A two-day Mexican remembrance (Nov 1–2, peaking Nov 2) where cempasúchil marigolds, candles, and papel picado welcome beloved ancestors home.',
  fest_hanukkah:
    'The eight-day Jewish Festival of Lights beginning on 25 Kislev (first candle kindled at sundown on 24 Kislev eve), often spanning late December into early January.',
  fest_thanksgiving:
    'Celebrated in the United States on the fourth Thursday of November as a harvest gathering of gratitude (Canada observes Thanksgiving earlier on the second Monday of October).',
};

export function getFestivalCulturalNote(festivalId: FestivalId): string {
  return FESTIVAL_CULTURAL_NOTES[festivalId];
}

/* ============================================================================
 * AUTHORITATIVE 2020–2036 MOVABLE FESTIVAL TABLE
 * ============================================================================
 *
 * Cross-verified against:
 * - Hong Kong Observatory / Purple Mountain Observatory (UTC+8) for Lunar New Year,
 *   Dragon Boat Festival, and Mid-Autumn Festival (noting 2027-02-06 23:56 CST and
 *   2030-02-03 00:07 CST).
 * - Drik Panchang / Indian Meteorological Dept (IST) for Holi (Rangwali Holi),
 *   Vesak (Buddha Purnima / UN Vesak), and Diwali (Lakshmi Puja).
 * - Official Iranian Solar Hijri calendar (1 Farvardin, Tehran solar-noon rule)
 *   for Nowruz.
 * - Umm al-Qura calendar for Eid al-Fitr (1 Shawwal) & Eid al-Adha (10 Dhu al-Hijjah),
 *   including 2033's double Eid al-Fitr (Jan 3 & Dec 23).
 * - Exact Hebrew calendar (25 Kislev = Day 1; eve is Day 1 - 1) for Hanukkah.
 */

type MovableYearTableEntry = {
  lunarNewYear: string;
  holiPeak: string;
  nowruzStart: string;
  easterSunday: string;
  eidAlFitrStarts: readonly string[];
  eidAlAdhaStarts: readonly string[];
  vesak: string;
  dragonBoat: string;
  midAutumn: string;
  diwaliPeak: string;
  hanukkahDay1: string;
  thanksgiving: string;
};

const MOVABLE_TABLE_2020_2036: Readonly<Record<number, MovableYearTableEntry>> = {
  2020: {
    lunarNewYear: '2020-01-25',
    holiPeak: '2020-03-10',
    nowruzStart: '2020-03-20',
    easterSunday: '2020-04-12',
    eidAlFitrStarts: ['2020-05-24'],
    eidAlAdhaStarts: ['2020-07-31'],
    vesak: '2020-05-07',
    dragonBoat: '2020-06-25',
    midAutumn: '2020-10-01',
    diwaliPeak: '2020-11-14',
    hanukkahDay1: '2020-12-11',
    thanksgiving: '2020-11-26',
  },
  2021: {
    lunarNewYear: '2021-02-12',
    holiPeak: '2021-03-29',
    nowruzStart: '2021-03-21',
    easterSunday: '2021-04-04',
    eidAlFitrStarts: ['2021-05-13'],
    eidAlAdhaStarts: ['2021-07-20'],
    vesak: '2021-05-26',
    dragonBoat: '2021-06-14',
    midAutumn: '2021-09-21',
    diwaliPeak: '2021-11-04',
    hanukkahDay1: '2021-11-29',
    thanksgiving: '2021-11-25',
  },
  2022: {
    lunarNewYear: '2022-02-01',
    holiPeak: '2022-03-18',
    nowruzStart: '2022-03-21',
    easterSunday: '2022-04-17',
    eidAlFitrStarts: ['2022-05-02'],
    eidAlAdhaStarts: ['2022-07-09'],
    vesak: '2022-05-16',
    dragonBoat: '2022-06-03',
    midAutumn: '2022-09-10',
    diwaliPeak: '2022-10-24',
    hanukkahDay1: '2022-12-19',
    thanksgiving: '2022-11-24',
  },
  2023: {
    lunarNewYear: '2023-01-22',
    holiPeak: '2023-03-08',
    nowruzStart: '2023-03-21',
    easterSunday: '2023-04-09',
    eidAlFitrStarts: ['2023-04-21'],
    eidAlAdhaStarts: ['2023-06-28'],
    vesak: '2023-05-05',
    dragonBoat: '2023-06-22',
    midAutumn: '2023-09-29',
    diwaliPeak: '2023-11-12',
    hanukkahDay1: '2023-12-08',
    thanksgiving: '2023-11-23',
  },
  2024: {
    lunarNewYear: '2024-02-10',
    holiPeak: '2024-03-25',
    nowruzStart: '2024-03-20',
    easterSunday: '2024-03-31',
    eidAlFitrStarts: ['2024-04-10'],
    eidAlAdhaStarts: ['2024-06-16'],
    vesak: '2024-05-23',
    dragonBoat: '2024-06-10',
    midAutumn: '2024-09-17',
    diwaliPeak: '2024-10-31',
    hanukkahDay1: '2024-12-26',
    thanksgiving: '2024-11-28',
  },
  2025: {
    lunarNewYear: '2025-01-29',
    holiPeak: '2025-03-14',
    nowruzStart: '2025-03-21',
    easterSunday: '2025-04-20',
    eidAlFitrStarts: ['2025-03-30'],
    eidAlAdhaStarts: ['2025-06-06'],
    vesak: '2025-05-12',
    dragonBoat: '2025-05-31',
    midAutumn: '2025-10-06',
    diwaliPeak: '2025-10-20',
    hanukkahDay1: '2025-12-15',
    thanksgiving: '2025-11-27',
  },
  2026: {
    lunarNewYear: '2026-02-17',
    holiPeak: '2026-03-04',
    nowruzStart: '2026-03-21',
    easterSunday: '2026-04-05',
    eidAlFitrStarts: ['2026-03-20'],
    eidAlAdhaStarts: ['2026-05-27'],
    vesak: '2026-05-01',
    dragonBoat: '2026-06-19',
    midAutumn: '2026-09-25',
    diwaliPeak: '2026-11-08',
    hanukkahDay1: '2026-12-05',
    thanksgiving: '2026-11-26',
  },
  2027: {
    lunarNewYear: '2027-02-06',
    holiPeak: '2027-03-22',
    nowruzStart: '2027-03-21',
    easterSunday: '2027-03-28',
    eidAlFitrStarts: ['2027-03-09'],
    eidAlAdhaStarts: ['2027-05-16'],
    vesak: '2027-05-20',
    dragonBoat: '2027-06-09',
    midAutumn: '2027-09-15',
    diwaliPeak: '2027-10-29',
    hanukkahDay1: '2027-12-25',
    thanksgiving: '2027-11-25',
  },
  2028: {
    lunarNewYear: '2028-01-26',
    holiPeak: '2028-03-11',
    nowruzStart: '2028-03-20',
    easterSunday: '2028-04-16',
    eidAlFitrStarts: ['2028-02-26'],
    eidAlAdhaStarts: ['2028-05-05'],
    vesak: '2028-05-09',
    dragonBoat: '2028-05-28',
    midAutumn: '2028-10-03',
    diwaliPeak: '2028-10-17',
    hanukkahDay1: '2028-12-13',
    thanksgiving: '2028-11-23',
  },
  2029: {
    lunarNewYear: '2029-02-13',
    holiPeak: '2029-03-01',
    nowruzStart: '2029-03-20',
    easterSunday: '2029-04-01',
    eidAlFitrStarts: ['2029-02-14'],
    eidAlAdhaStarts: ['2029-04-24'],
    vesak: '2029-05-27',
    dragonBoat: '2029-06-16',
    midAutumn: '2029-09-22',
    diwaliPeak: '2029-11-05',
    hanukkahDay1: '2029-12-02',
    thanksgiving: '2029-11-22',
  },
  2030: {
    lunarNewYear: '2030-02-03',
    holiPeak: '2030-03-20',
    nowruzStart: '2030-03-21',
    easterSunday: '2030-04-21',
    eidAlFitrStarts: ['2030-02-04'],
    eidAlAdhaStarts: ['2030-04-13'],
    vesak: '2030-05-17',
    dragonBoat: '2030-06-05',
    midAutumn: '2030-09-12',
    diwaliPeak: '2030-10-26',
    hanukkahDay1: '2030-12-21',
    thanksgiving: '2030-11-28',
  },
  2031: {
    lunarNewYear: '2031-01-23',
    holiPeak: '2031-03-09',
    nowruzStart: '2031-03-21',
    easterSunday: '2031-04-13',
    eidAlFitrStarts: ['2031-01-24'],
    eidAlAdhaStarts: ['2031-04-02'],
    vesak: '2031-05-07',
    dragonBoat: '2031-06-24',
    midAutumn: '2031-10-01',
    diwaliPeak: '2031-11-14',
    hanukkahDay1: '2031-12-10',
    thanksgiving: '2031-11-27',
  },
  2032: {
    lunarNewYear: '2032-02-11',
    holiPeak: '2032-03-27',
    nowruzStart: '2032-03-20',
    easterSunday: '2032-03-28',
    eidAlFitrStarts: ['2032-01-14'],
    eidAlAdhaStarts: ['2032-03-22'],
    vesak: '2032-05-25',
    dragonBoat: '2032-06-12',
    midAutumn: '2032-09-19',
    diwaliPeak: '2032-11-02',
    hanukkahDay1: '2032-11-28',
    thanksgiving: '2032-11-25',
  },
  2033: {
    lunarNewYear: '2033-01-31',
    holiPeak: '2033-03-16',
    nowruzStart: '2033-03-20',
    easterSunday: '2033-04-17',
    eidAlFitrStarts: ['2033-01-03', '2033-12-23'],
    eidAlAdhaStarts: ['2033-03-12'],
    vesak: '2033-05-14',
    dragonBoat: '2033-06-01',
    midAutumn: '2033-09-08',
    diwaliPeak: '2033-10-22',
    hanukkahDay1: '2033-12-17',
    thanksgiving: '2033-11-24',
  },
  2034: {
    lunarNewYear: '2034-02-19',
    holiPeak: '2034-03-05',
    nowruzStart: '2034-03-21',
    easterSunday: '2034-04-09',
    eidAlFitrStarts: ['2034-12-12'],
    eidAlAdhaStarts: ['2034-03-01'],
    vesak: '2034-05-03',
    dragonBoat: '2034-06-20',
    midAutumn: '2034-09-27',
    diwaliPeak: '2034-11-10',
    hanukkahDay1: '2034-12-07',
    thanksgiving: '2034-11-23',
  },
  2035: {
    lunarNewYear: '2035-02-08',
    holiPeak: '2035-03-24',
    nowruzStart: '2035-03-21',
    easterSunday: '2035-03-25',
    eidAlFitrStarts: ['2035-12-01'],
    eidAlAdhaStarts: ['2035-02-19'],
    vesak: '2035-05-22',
    dragonBoat: '2035-06-10',
    midAutumn: '2035-09-16',
    diwaliPeak: '2035-10-30',
    hanukkahDay1: '2035-12-26',
    thanksgiving: '2035-11-22',
  },
  2036: {
    lunarNewYear: '2036-01-28',
    holiPeak: '2036-03-12',
    nowruzStart: '2036-03-20',
    easterSunday: '2036-04-13',
    eidAlFitrStarts: ['2036-11-19'],
    eidAlAdhaStarts: ['2036-02-08'],
    vesak: '2036-05-10',
    dragonBoat: '2036-05-30',
    midAutumn: '2036-10-04',
    diwaliPeak: '2036-10-18',
    hanukkahDay1: '2036-12-14',
    thanksgiving: '2036-11-27',
  },
};

/* ============================================================================
 * PURE-TS ASTRONOMICAL & CALENDRICAL FALLBACK ALGORITHMS (1900–2199)
 * ============================================================================ */

/** Meeus / Jones / Butcher Gregorian Easter Sunday. */
export function computeGregorianEasterDateKey(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return formatDateKey(year, month, day);
}

/** Meeus Julian Easter converted to the proleptic Gregorian calendar (1900–2199). */
export function computeOrthodoxEasterDateKey(year: number): string {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const julianMonth = Math.floor((d + e + 114) / 31);
  const julianDay = ((d + e + 114) % 31) + 1;
  // Julian-to-Gregorian offset: floor(year/100) - floor(year/400) - 2
  const centuryDrift = Math.floor(year / 100) - Math.floor(year / 400) - 2;
  const baseKey = formatDateKey(year, julianMonth, julianDay);
  return addCalendarDays(baseKey, centuryDrift);
}

/** US Thanksgiving: 4th Thursday of November. */
export function computeThanksgivingDateKey(year: number): string {
  const nov1DayOfWeek = new Date(Date.UTC(year, 10, 1)).getUTCDay(); // 0=Sun..4=Thu
  const firstThursday = 1 + ((4 - nov1DayOfWeek + 7) % 7);
  return formatDateKey(year, 11, firstThursday + 21);
}

/** Approximate Delta-T (TT - UT) in days for 1900–2199 (Espenak / Meeus polynomial). */
function approxDeltaTDays(year: number): number {
  let seconds: number;
  if (year < 2005) {
    const t = year - 2000;
    seconds = 63.86 + 0.3345 * t - 0.060374 * t * t;
  } else if (year < 2050) {
    const t = year - 2000;
    seconds = 62.92 + 0.32217 * t + 0.005589 * t * t;
  } else {
    const u = (year - 1820) / 100;
    seconds = -20 + 32 * u * u - 0.5628 * (2150 - year);
  }
  return seconds / 86400;
}

/** Meeus Ch. 27 vernal equinox Julian Ephemeris Day (JDE) converted to UT JD. */
function vernalEquinoxJdUt(year: number): number {
  const y = (year - 2000) / 1000;
  const y2 = y * y;
  const y3 = y2 * y;
  const y4 = y3 * y;
  const jde0 = 2451623.80984 + 365242.37404 * y + 0.05169 * y2 - 0.00411 * y3 - 0.00057 * y4;
  const T = (jde0 - 2451545.0) / 36525;
  const W = 35999.373 * T - 2.47;
  const dLambda = 1 + 0.0334 * Math.cos(W * DEG_TO_RAD) + 0.0007 * Math.cos(2 * W * DEG_TO_RAD);
  // Leading 10 periodic terms of Table 27.C
  const terms: readonly [number, number, number][] = [
    [485, 324.96, 1934.136],
    [203, 337.23, 32964.467],
    [199, 342.08, 20.186],
    [182, 27.85, 445267.112],
    [156, 73.14, 45036.886],
    [136, 171.52, 22518.443],
    [77, 222.54, 65928.934],
    [74, 296.72, 3034.906],
    [70, 243.58, 9037.513],
    [58, 119.81, 33718.147],
  ];
  let S = 0;
  for (const [A, B, C] of terms) {
    S += A * Math.cos((B + C * T) * DEG_TO_RAD);
  }
  const jde = jde0 + (0.00001 * S) / dLambda;
  return jde - approxDeltaTDays(year);
}

/** Nowruz (1 Farvardin) via Meeus vernal equinox + Tehran astronomical solar-noon rule. */
export function computeNowruzDateKey(year: number): string {
  const eqJdUt = vernalEquinoxJdUt(year);
  // Tehran true solar noon on March 20 (~51.4°E, equation of time ≈ -7.4 min) is ~08:37 UT (12:07 IRST).
  const eqDateTehran = jdToDateKeyAtOffset(eqJdUt, 3.5);
  const eqHourTehran = jdToLocalHourAtOffset(eqJdUt, 3.5);
  const solarNoonTehran = 12.12;
  if (eqHourTehran >= solarNoonTehran) {
    return addCalendarDays(eqDateTehran, 1);
  }
  return eqDateTehran;
}

/* --- Reingold-Dershowitz Exact Hebrew Calendar Arithmetic (25 Kislev = Hanukkah Day 1) --- */

function isHebrewLeapYear(hebrewYear: number): boolean {
  return (7 * hebrewYear + 1) % 19 < 7;
}

/** Elapsed days from Hebrew epoch (Molad Beharad) to 1 Tishrei of `hebrewYear`. */
function hebrewCalendarElapsedDays(hebrewYear: number): number {
  const monthsElapsed = Math.floor((235 * hebrewYear - 234) / 19);
  const partsElapsed = 12084 + 13753 * monthsElapsed;
  let day = 29 * monthsElapsed + Math.floor(partsElapsed / 25920);
  if ((3 * (day + 1)) % 7 < 3) {
    day += 1;
  }
  return day;
}

function hebrewNewYearDelay(hebrewYear: number): number {
  const ny0 = hebrewCalendarElapsedDays(hebrewYear - 1);
  const ny1 = hebrewCalendarElapsedDays(hebrewYear);
  const ny2 = hebrewCalendarElapsedDays(hebrewYear + 1);
  if (ny2 - ny1 === 356) return 2;
  if (ny1 - ny0 === 382) return 1;
  return 0;
}

function hebrewYearStartJdn(hebrewYear: number): number {
  // Hebrew epoch 1 Tishrei Year 1 = JDN 347998 (Sept 7, 3761 BCE Julian)
  return 347998 + hebrewCalendarElapsedDays(hebrewYear) + hebrewNewYearDelay(hebrewYear);
}

function hebrewYearDays(hebrewYear: number): number {
  return hebrewYearStartJdn(hebrewYear + 1) - hebrewYearStartJdn(hebrewYear);
}

/** Exact Gregorian date of Hanukkah Day 1 (25 Kislev) falling in Gregorian `year`. */
export function computeHanukkahDay1DateKey(year: number): string {
  // 25 Kislev of Hebrew year (year + 3761) falls in Nov/Dec of Gregorian `year`.
  const hebrewYear = year + 3761;
  const tishrei1Jdn = hebrewYearStartJdn(hebrewYear);
  const yearLen = hebrewYearDays(hebrewYear);
  // Tishrei always has 30 days; Cheshvan has 30 days in complete (shlemah) years (355 or 385), else 29.
  const cheshvanDays = yearLen % 10 === 5 ? 30 : 29;
  const kislev25Jdn = tishrei1Jdn + 30 + cheshvanDays + 24;
  return jdnToGregorianDateKey(kislev25Jdn);
}

/* --- Tabular Islamic Calendar (Civil / 30-year cycle) --- */

const ISLAMIC_EPOCH_JDN = 1948440; // 1 Muharram 1 AH = July 16, 622 CE Julian

function islamicToJdn(hijriYear: number, hijriMonth: number, hijriDay: number): number {
  return (
    hijriDay +
    Math.ceil(29.5 * (hijriMonth - 1)) +
    (hijriYear - 1) * 354 +
    Math.floor((3 + 11 * hijriYear) / 30) +
    ISLAMIC_EPOCH_JDN -
    1
  );
}

/**
 * Returns all Gregorian `YYYY-MM-DD` start dates within Gregorian `year`
 * for a given Hijri month/day (0, 1, or 2 occurrences).
 */
function computeIslamicDatesInGregorianYear(
  year: number,
  hijriMonth: number,
  hijriDay: number,
): string[] {
  const jan1Jdn = gregorianToJdn(year, 1, 1);
  const dec31Jdn = gregorianToJdn(year, 12, 31);
  const approxHijriYear = Math.floor(((year - 622) * 33) / 32);
  const dates: string[] = [];
  for (let hy = approxHijriYear - 2; hy <= approxHijriYear + 2; hy++) {
    const jdn = islamicToJdn(hy, hijriMonth, hijriDay);
    if (jdn >= jan1Jdn && jdn <= dec31Jdn) {
      dates.push(jdnToGregorianDateKey(jdn));
    }
  }
  return dates.sort();
}

/* --- Meeus Solar Longitude (Ch. 25) & Lunar Phases (Ch. 49) --- */

function sunApparentLongitude(jdUt: number): number {
  const T = (jdUt - 2451545.0) / 36525.0;
  const L0 = (280.46646 + 36000.76983 * T + 0.0003032 * T * T) % 360;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * DEG_TO_RAD;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M);
  const omega = (125.04 - 1934.136 * T) * DEG_TO_RAD;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega);
  return ((lambda % 360) + 360) % 360;
}

/**
 * Meeus Ch. 49 lunar phase Julian Day (UT).
 * Integer `k` = New Moon; `k + 0.5` = Full Moon.
 */
function moonPhaseJdUt(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  const jde =
    2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = (2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3) * DEG_TO_RAD;
  const Mp =
    (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) *
    DEG_TO_RAD;
  const F =
    (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) *
    DEG_TO_RAD;
  const Om = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * DEG_TO_RAD;
  const isFull = Math.abs(k - Math.floor(k) - 0.5) < 0.01;

  const c1 = isFull ? -0.40614 : -0.4072;
  const c2 = isFull ? 0.17302 : 0.17241;
  const c3 = isFull ? 0.01614 : 0.01608;
  const c4 = isFull ? 0.01043 : 0.01039;
  const c5 = isFull ? 0.00734 : 0.00739;
  const c6 = isFull ? -0.00515 : -0.00514;
  const c7 = isFull ? 0.00209 : 0.00208;

  const corr =
    c1 * Math.sin(Mp) +
    c2 * E * Math.sin(M) +
    c3 * Math.sin(2 * Mp) +
    c4 * Math.sin(2 * F) +
    c5 * E * Math.sin(Mp - M) +
    c6 * E * Math.sin(Mp + M) +
    c7 * E * E * Math.sin(2 * M) -
    0.00111 * Math.sin(Mp - 2 * F) -
    0.00057 * Math.sin(Mp + 2 * F) +
    0.00056 * E * Math.sin(2 * Mp + M) -
    0.00042 * Math.sin(3 * Mp) +
    0.00042 * E * Math.sin(M + 2 * F) +
    0.00038 * E * Math.sin(M - 2 * F) -
    0.00024 * E * Math.sin(2 * Mp - M) -
    0.00017 * Math.sin(Om);

  const approxYear = 2000 + k / 12.3685;
  return jde + corr - approxDeltaTDays(approxYear);
}

/** Find UT JD when apparent solar longitude equals `targetDeg` near `seedJdUt`. */
function findSolarLongitudeJdUt(targetDeg: number, seedJdUt: number): number {
  let jd = seedJdUt;
  for (let i = 0; i < 6; i++) {
    const lam = sunApparentLongitude(jd);
    let diff = targetDeg - lam;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    jd += (diff / 360) * 365.2422;
    if (Math.abs(diff) < 1e-5) break;
  }
  return jd;
}

/**
 * Pure-TS Chinese Lunisolar fallback (UTC+8 Beijing civil day + Zhongqi leap-month rule).
 * Computes Lunar New Year (1/1), Dragon Boat Festival (5/5), and Mid-Autumn (8/15).
 */
function computeChineseFestivalsFallback(year: number): {
  lunarNewYear: string;
  dragonBoat: string;
  midAutumn: string;
} {
  // Winter solstice (270°) in `year - 1` and `year`
  const wsPrev = findSolarLongitudeJdUt(270, gregorianToJdn(year - 1, 12, 21) - 0.5);
  const wsCurr = findSolarLongitudeJdUt(270, gregorianToJdn(year, 12, 21) - 0.5);
  const wsPrevDay = dateKeyToJdn(jdToDateKeyAtOffset(wsPrev, 8));
  const wsCurrDay = dateKeyToJdn(jdToDateKeyAtOffset(wsCurr, 8));

  // Collect new moons from ~Nov of year-1 through Jan of year+1
  const kBase = Math.floor((year - 1 + 10.5 / 12 - 2000) * 12.3685);
  const newMoonDays: number[] = [];
  for (let i = -1; i <= 16; i++) {
    const jd = moonPhaseJdUt(kBase + i);
    const cstDay = dateKeyToJdn(jdToDateKeyAtOffset(jd, 8));
    if (newMoonDays.length === 0 || cstDay > newMoonDays[newMoonDays.length - 1]) {
      newMoonDays.push(cstDay);
    }
  }

  // Month 11 of year-1 is the lunar month whose start <= wsPrevDay < next start
  let m11PrevIdx = 0;
  for (let i = 0; i < newMoonDays.length - 1; i++) {
    if (newMoonDays[i] <= wsPrevDay && wsPrevDay < newMoonDays[i + 1]) {
      m11PrevIdx = i;
      break;
    }
  }
  // Month 11 of `year`
  let m11CurrIdx = m11PrevIdx + 12;
  for (let i = m11PrevIdx + 11; i < newMoonDays.length - 1; i++) {
    if (newMoonDays[i] <= wsCurrDay && wsCurrDay < newMoonDays[i + 1]) {
      m11CurrIdx = i;
      break;
    }
  }

  const suiLength = m11CurrIdx - m11PrevIdx; // 12 or 13 lunations between winter solstices
  let leapMonthOffset = -1; // offset relative to m11PrevIdx
  if (suiLength === 13) {
    // First month after Month 11 that does NOT contain a Major Solar Term (30° multiple)
    for (let offset = 1; offset <= 12; offset++) {
      const startDay = newMoonDays[m11PrevIdx + offset];
      const endDay = newMoonDays[m11PrevIdx + offset + 1];
      // Evaluate solar longitude at 00:00 CST of startDay and endDay
      const startJd = startDay - 0.5 - 8 / 24;
      const endJd = endDay - 0.5 - 8 / 24;
      const zStart = Math.floor(sunApparentLongitude(startJd) / 30);
      const zEnd = Math.floor(sunApparentLongitude(endJd) / 30);
      if (zStart === zEnd) {
        leapMonthOffset = offset;
        break;
      }
    }
  }

  // Assign lunar month numbers (11, 12, 1, 2, ..., 10) skipping the leap month
  const monthStartByNumber = new Map<number, number>();
  let monthNum = 11;
  for (let offset = 0; offset < suiLength; offset++) {
    if (offset === leapMonthOffset) {
      continue;
    }
    if (!monthStartByNumber.has(monthNum)) {
      monthStartByNumber.set(monthNum, newMoonDays[m11PrevIdx + offset]);
    }
    monthNum = monthNum === 12 ? 1 : monthNum + 1;
  }

  const m1Start = monthStartByNumber.get(1) ?? gregorianToJdn(year, 2, 1);
  const m5Start = monthStartByNumber.get(5) ?? m1Start + 118;
  const m8Start = monthStartByNumber.get(8) ?? m1Start + 207;

  return {
    lunarNewYear: jdnToGregorianDateKey(m1Start),
    dragonBoat: jdnToGregorianDateKey(m5Start + 4),
    midAutumn: jdnToGregorianDateKey(m8Start + 14),
  };
}

/**
 * Pure-TS Hindu / Buddhist Lunisolar fallback (IST UTC+5:30 + Lahiri Ayanamsa).
 * Computes Holi (Rangwali Holi), Vesak (Vaishakha Purnima), and Diwali (Lakshmi Puja).
 */
function computeSouthAsianFestivalsFallback(year: number): {
  holiPeak: string;
  vesak: string;
  diwaliPeak: string;
} {
  const ayanamsa = 23.85 + 0.0139697 * (year - 2000);
  const kStart = Math.floor((year - 2000) * 12.3685) - 1;

  let holiPeak = formatDateKey(year, 3, 15);
  let vesak = formatDateKey(year, 5, 15);
  let diwaliPeak = formatDateKey(year, 11, 1);

  for (let i = 0; i < 16; i++) {
    // Full moons for Holi & Vesak
    const jdFull = moonPhaseJdUt(kStart + i + 0.5);
    const istFullDate = jdToDateKeyAtOffset(jdFull, 5.5);
    if (istFullDate.startsWith(`${pad4(year)}-`)) {
      const lam = sunApparentLongitude(jdFull);
      const siderealSun = (((lam - ayanamsa) % 360) + 360) % 360;
      const istHour = jdToLocalHourAtOffset(jdFull, 5.5);

      // Phalguna Purnima: sidereal Sun near Kumbha/Meena transition (315°..347°)
      if (siderealSun >= 315 && siderealSun <= 347) {
        holiPeak = istHour >= 17 ? addCalendarDays(istFullDate, 1) : istFullDate;
      }

      // Vaishakha Purnima (Vesak): sidereal Sun in Mesha / early Vrishabha (15°..46°)
      if (siderealSun >= 15 && siderealSun <= 46) {
        vesak = istHour < 2 ? addCalendarDays(istFullDate, -1) : istFullDate;
      }
    }

    // New moons for Diwali (Kartika Amavasya: sidereal Sun in Tula / Libra 180°..210°)
    const jdNew = moonPhaseJdUt(kStart + i);
    const istNewDate = jdToDateKeyAtOffset(jdNew, 5.5);
    if (istNewDate.startsWith(`${pad4(year)}-`)) {
      const lam = sunApparentLongitude(jdNew);
      const siderealSun = (((lam - ayanamsa) % 360) + 360) % 360;
      const istHour = jdToLocalHourAtOffset(jdNew, 5.5);
      if (siderealSun >= 180 && siderealSun < 210) {
        diwaliPeak = istHour < 18.5 ? addCalendarDays(istNewDate, -1) : istNewDate;
      }
    }
  }

  return { holiPeak, vesak, diwaliPeak };
}

function getMovableEntryForYear(year: number): MovableYearTableEntry {
  const cached = MOVABLE_TABLE_2020_2036[year];
  if (cached) return cached;

  const chinese = computeChineseFestivalsFallback(year);
  const southAsian = computeSouthAsianFestivalsFallback(year);
  return {
    lunarNewYear: chinese.lunarNewYear,
    holiPeak: southAsian.holiPeak,
    nowruzStart: computeNowruzDateKey(year),
    easterSunday: computeGregorianEasterDateKey(year),
    eidAlFitrStarts: computeIslamicDatesInGregorianYear(year, 10, 1),
    eidAlAdhaStarts: computeIslamicDatesInGregorianYear(year, 12, 10),
    vesak: southAsian.vesak,
    dragonBoat: chinese.dragonBoat,
    midAutumn: chinese.midAutumn,
    diwaliPeak: southAsian.diwaliPeak,
    hanukkahDay1: computeHanukkahDay1DateKey(year),
    thanksgiving: computeThanksgivingDateKey(year),
  };
}

/* ============================================================================
 * OCCURRENCE BUILDERS & PUBLIC QUERIES
 * ============================================================================ */

function makeOccurrence(
  festivalId: FestivalId,
  year: number,
  startDate: string,
  endDate: string,
  peakDate: string,
  eveDate?: string,
): FestivalOccurrence {
  const totalDays = diffCalendarDays(startDate, endDate) + 1;
  return eveDate
    ? { festivalId, year, startDate, endDate, peakDate, totalDays, eveDate }
    : { festivalId, year, startDate, endDate, peakDate, totalDays };
}

const yearOccurrenceCache = new Map<number, readonly FestivalOccurrence[]>();

/**
 * Returns every festival occurrence whose anchor/start falls in Gregorian `year`,
 * sorted chronologically by `startDate`, then `peakDate`, then `festivalId`.
 * Note: Islamic festivals (Eid al-Fitr, Eid al-Adha) may appear 0, 1, or 2 times
 * in a Gregorian year (e.g. Eid al-Fitr occurs on 2033-01-03 AND 2033-12-23).
 */
export function getFestivalOccurrencesForYear(year: number): FestivalOccurrence[] {
  const safeYear = Math.max(1900, Math.min(2199, Math.trunc(year)));
  const cached = yearOccurrenceCache.get(safeYear);
  if (cached) {
    return cached.map((item) => ({ ...item }));
  }

  const movable = getMovableEntryForYear(safeYear);
  const occurrences: FestivalOccurrence[] = [
    // Fixed single-day festivals
    makeOccurrence(
      'fest_new_years_day',
      safeYear,
      formatDateKey(safeYear, 1, 1),
      formatDateKey(safeYear, 1, 1),
      formatDateKey(safeYear, 1, 1),
    ),
    makeOccurrence(
      'fest_valentines_day',
      safeYear,
      formatDateKey(safeYear, 2, 14),
      formatDateKey(safeYear, 2, 14),
      formatDateKey(safeYear, 2, 14),
    ),
    makeOccurrence(
      'fest_st_patricks_day',
      safeYear,
      formatDateKey(safeYear, 3, 17),
      formatDateKey(safeYear, 3, 17),
      formatDateKey(safeYear, 3, 17),
    ),
    makeOccurrence(
      'fest_earth_day',
      safeYear,
      formatDateKey(safeYear, 4, 22),
      formatDateKey(safeYear, 4, 22),
      formatDateKey(safeYear, 4, 22),
    ),
    makeOccurrence(
      'fest_halloween',
      safeYear,
      formatDateKey(safeYear, 10, 31),
      formatDateKey(safeYear, 10, 31),
      formatDateKey(safeYear, 10, 31),
    ),
    makeOccurrence(
      'fest_new_years_eve',
      safeYear,
      formatDateKey(safeYear, 12, 31),
      formatDateKey(safeYear, 12, 31),
      formatDateKey(safeYear, 12, 31),
    ),

    // Fixed multi-day festivals
    makeOccurrence(
      'fest_songkran',
      safeYear,
      formatDateKey(safeYear, 4, 13),
      formatDateKey(safeYear, 4, 15),
      formatDateKey(safeYear, 4, 13),
    ),
    makeOccurrence(
      'fest_dia_de_los_muertos',
      safeYear,
      formatDateKey(safeYear, 11, 1),
      formatDateKey(safeYear, 11, 2),
      formatDateKey(safeYear, 11, 2),
    ),
    makeOccurrence(
      'fest_christmas_day',
      safeYear,
      formatDateKey(safeYear, 12, 24),
      formatDateKey(safeYear, 12, 26),
      formatDateKey(safeYear, 12, 25),
    ),

    // Movable East Asian lunisolar festivals
    makeOccurrence(
      'fest_lunar_new_year',
      safeYear,
      movable.lunarNewYear,
      addCalendarDays(movable.lunarNewYear, 2),
      movable.lunarNewYear,
    ),
    makeOccurrence(
      'fest_lantern_festival',
      safeYear,
      addCalendarDays(movable.lunarNewYear, 14),
      addCalendarDays(movable.lunarNewYear, 14),
      addCalendarDays(movable.lunarNewYear, 14),
    ),
    makeOccurrence(
      'fest_dragon_boat',
      safeYear,
      movable.dragonBoat,
      movable.dragonBoat,
      movable.dragonBoat,
    ),
    makeOccurrence(
      'fest_mid_autumn',
      safeYear,
      movable.midAutumn,
      movable.midAutumn,
      movable.midAutumn,
    ),

    // Movable South Asian & Buddhist festivals
    makeOccurrence(
      'fest_holi',
      safeYear,
      addCalendarDays(movable.holiPeak, -1),
      movable.holiPeak,
      movable.holiPeak,
    ),
    makeOccurrence('fest_vesak', safeYear, movable.vesak, movable.vesak, movable.vesak),
    makeOccurrence(
      'fest_diwali',
      safeYear,
      addCalendarDays(movable.diwaliPeak, -2),
      addCalendarDays(movable.diwaliPeak, 2),
      movable.diwaliPeak,
    ),

    // Movable Solar / Christian / Hebrew / Harvest festivals
    makeOccurrence(
      'fest_nowruz',
      safeYear,
      movable.nowruzStart,
      addCalendarDays(movable.nowruzStart, 2),
      movable.nowruzStart,
    ),
    makeOccurrence(
      'fest_easter',
      safeYear,
      addCalendarDays(movable.easterSunday, -2),
      addCalendarDays(movable.easterSunday, 1),
      movable.easterSunday,
    ),
    makeOccurrence(
      'fest_hanukkah',
      safeYear,
      movable.hanukkahDay1,
      addCalendarDays(movable.hanukkahDay1, 7),
      movable.hanukkahDay1,
      addCalendarDays(movable.hanukkahDay1, -1),
    ),
    makeOccurrence(
      'fest_thanksgiving',
      safeYear,
      movable.thanksgiving,
      movable.thanksgiving,
      movable.thanksgiving,
    ),
  ];

  // Islamic lunar festivals (0, 1, or 2 occurrences per Gregorian year)
  for (const fitrStart of movable.eidAlFitrStarts) {
    occurrences.push(
      makeOccurrence(
        'fest_eid_al_fitr',
        safeYear,
        fitrStart,
        addCalendarDays(fitrStart, 2),
        fitrStart,
      ),
    );
  }
  for (const adhaStart of movable.eidAlAdhaStarts) {
    occurrences.push(
      makeOccurrence(
        'fest_eid_al_adha',
        safeYear,
        adhaStart,
        addCalendarDays(adhaStart, 3),
        adhaStart,
      ),
    );
  }

  occurrences.sort((a, b) => {
    const startCmp = a.startDate.localeCompare(b.startDate);
    if (startCmp !== 0) return startCmp;
    const peakCmp = a.peakDate.localeCompare(b.peakDate);
    if (peakCmp !== 0) return peakCmp;
    return a.festivalId.localeCompare(b.festivalId);
  });

  yearOccurrenceCache.set(safeYear, occurrences);
  return occurrences.map((item) => ({ ...item }));
}

/**
 * Returns ALL active festivals whose inclusive window contains `dateKey`.
 * Checks `year - 1` and `year` so cross-year spans (e.g. Hanukkah Dec→Jan or
 * late-December Eid) match seamlessly on January dates.
 *
 * Ordering:
 * 1. Peak day (`isPeakDay === true`) first
 * 2. Narrower span (`totalDays` ascending) so single-day peak holidays lead
 *    over multi-day windows
 * 3. Earlier day in window (`dayIndex` ascending), then deterministic ID sort
 */
export function getActiveFestivalsForDate(dateKey: string): ActiveFestivalMatch[] {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return [];

  const candidates = [
    ...getFestivalOccurrencesForYear(parts.year - 1),
    ...getFestivalOccurrencesForYear(parts.year),
  ];

  const matches: ActiveFestivalMatch[] = [];
  for (const occurrence of candidates) {
    if (dateKey >= occurrence.startDate && dateKey <= occurrence.endDate) {
      const dayIndex = diffCalendarDays(occurrence.startDate, dateKey) + 1;
      matches.push({
        festivalId: occurrence.festivalId,
        occurrence,
        dayIndex,
        totalDays: occurrence.totalDays,
        isPeakDay: dateKey === occurrence.peakDate,
      });
    }
  }

  matches.sort((a, b) => {
    if (a.isPeakDay !== b.isPeakDay) return a.isPeakDay ? -1 : 1;
    if (a.totalDays !== b.totalDays) return a.totalDays - b.totalDays;
    if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
    return a.festivalId.localeCompare(b.festivalId);
  });

  return matches;
}

/**
 * Returns the next `limit` upcoming festivals whose `startDate` is strictly after `dateKey`.
 */
export function getUpcomingFestivals(dateKey: string, limit = 3): UpcomingFestival[] {
  const parts = parseDateKeyParts(dateKey);
  if (!parts || limit <= 0) return [];

  const candidates = [
    ...getFestivalOccurrencesForYear(parts.year),
    ...getFestivalOccurrencesForYear(parts.year + 1),
  ];

  const upcoming: UpcomingFestival[] = [];
  for (const occurrence of candidates) {
    if (occurrence.startDate > dateKey) {
      upcoming.push({
        festivalId: occurrence.festivalId,
        startDate: occurrence.startDate,
        peakDate: occurrence.peakDate,
        daysUntil: diffCalendarDays(dateKey, occurrence.startDate),
      });
    }
  }

  upcoming.sort((a, b) => {
    if (a.daysUntil !== b.daysUntil) return a.daysUntil - b.daysUntil;
    const peakCmp = a.peakDate.localeCompare(b.peakDate);
    if (peakCmp !== 0) return peakCmp;
    return a.festivalId.localeCompare(b.festivalId);
  });

  return upcoming.slice(0, limit);
}

/** Exported for unit verification and cross-year diagnostics. */
export { isHebrewLeapYear as _isHebrewLeapYear, MS_PER_DAY as _MS_PER_DAY };
