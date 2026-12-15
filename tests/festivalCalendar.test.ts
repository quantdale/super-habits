import { describe, expect, it } from 'vitest';
import {
  ALL_FESTIVAL_IDS,
  computeGregorianEasterDateKey,
  computeHanukkahDay1DateKey,
  computeNowruzDateKey,
  computeOrthodoxEasterDateKey,
  computeThanksgivingDateKey,
  getActiveFestivalsForDate,
  getFestivalCulturalNote,
  getFestivalOccurrencesForYear,
  getUpcomingFestivals,
  type FestivalId,
  type FestivalOccurrence,
} from '@/reboot/progression/festivalCalendar';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function addDaysUtc(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function isValidDateKey(dateKey: string): boolean {
  if (!DATE_KEY_RE.test(dateKey)) return false;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function getOccurrencesById(year: number, festivalId: FestivalId): FestivalOccurrence[] {
  return getFestivalOccurrencesForYear(year).filter((occ) => occ.festivalId === festivalId);
}

type ExpectedYearDates = {
  year: number;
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

const AUTHORITATIVE_2024_2035: readonly ExpectedYearDates[] = [
  {
    year: 2024,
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
  {
    year: 2025,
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
  {
    year: 2026,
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
  {
    year: 2027,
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
  {
    year: 2028,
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
  {
    year: 2029,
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
  {
    year: 2030,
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
  {
    year: 2031,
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
  {
    year: 2032,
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
  {
    year: 2033,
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
  {
    year: 2034,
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
  {
    year: 2035,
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
];

describe('World Festival Calendar (22 Global Festivals)', () => {
  it('registers all 22 unique festival IDs with non-empty cultural notes', () => {
    expect(ALL_FESTIVAL_IDS).toHaveLength(22);
    expect(new Set(ALL_FESTIVAL_IDS).size).toBe(22);

    for (const id of ALL_FESTIVAL_IDS) {
      const note = getFestivalCulturalNote(id);
      expect(typeof note, `${id} note is string`).toBe('string');
      expect(note.trim().length, `${id} note is non-empty`).toBeGreaterThan(20);
    }
  });

  it.each(AUTHORITATIVE_2024_2035)(
    'matches authoritative festival dates and spans for $year',
    (expected) => {
      const { year } = expected;
      const all = getFestivalOccurrencesForYear(year);
      // Every festival appears at least once in 2024-2035 (23 total in 2033 due to double Eid al-Fitr)
      expect(all.length).toBe(year === 2033 ? 23 : 22);

      // Fixed-date festivals
      expect(getOccurrencesById(year, 'fest_new_years_day')[0]).toMatchObject({
        startDate: `${year}-01-01`,
        peakDate: `${year}-01-01`,
        endDate: `${year}-01-01`,
        totalDays: 1,
      });
      expect(getOccurrencesById(year, 'fest_valentines_day')[0]).toMatchObject({
        startDate: `${year}-02-14`,
        peakDate: `${year}-02-14`,
        endDate: `${year}-02-14`,
        totalDays: 1,
      });
      expect(getOccurrencesById(year, 'fest_st_patricks_day')[0]).toMatchObject({
        startDate: `${year}-03-17`,
        peakDate: `${year}-03-17`,
        endDate: `${year}-03-17`,
        totalDays: 1,
      });
      expect(getOccurrencesById(year, 'fest_songkran')[0]).toMatchObject({
        startDate: `${year}-04-13`,
        peakDate: `${year}-04-13`,
        endDate: `${year}-04-15`,
        totalDays: 3,
      });
      expect(getOccurrencesById(year, 'fest_earth_day')[0]).toMatchObject({
        startDate: `${year}-04-22`,
        peakDate: `${year}-04-22`,
        endDate: `${year}-04-22`,
        totalDays: 1,
      });
      expect(getOccurrencesById(year, 'fest_halloween')[0]).toMatchObject({
        startDate: `${year}-10-31`,
        peakDate: `${year}-10-31`,
        endDate: `${year}-10-31`,
        totalDays: 1,
      });
      expect(getOccurrencesById(year, 'fest_dia_de_los_muertos')[0]).toMatchObject({
        startDate: `${year}-11-01`,
        peakDate: `${year}-11-02`,
        endDate: `${year}-11-02`,
        totalDays: 2,
      });
      expect(getOccurrencesById(year, 'fest_christmas_day')[0]).toMatchObject({
        startDate: `${year}-12-24`,
        peakDate: `${year}-12-25`,
        endDate: `${year}-12-26`,
        totalDays: 3,
      });
      expect(getOccurrencesById(year, 'fest_new_years_eve')[0]).toMatchObject({
        startDate: `${year}-12-31`,
        peakDate: `${year}-12-31`,
        endDate: `${year}-12-31`,
        totalDays: 1,
      });

      // Lunar New Year & Lantern Festival (always LNY + 14d)
      expect(getOccurrencesById(year, 'fest_lunar_new_year')[0]).toMatchObject({
        startDate: expected.lunarNewYear,
        peakDate: expected.lunarNewYear,
        endDate: addDaysUtc(expected.lunarNewYear, 2),
        totalDays: 3,
      });
      const expectedLantern = addDaysUtc(expected.lunarNewYear, 14);
      expect(getOccurrencesById(year, 'fest_lantern_festival')[0]).toMatchObject({
        startDate: expectedLantern,
        peakDate: expectedLantern,
        endDate: expectedLantern,
        totalDays: 1,
      });

      // Holi (2-day: eve + peak)
      expect(getOccurrencesById(year, 'fest_holi')[0]).toMatchObject({
        startDate: addDaysUtc(expected.holiPeak, -1),
        peakDate: expected.holiPeak,
        endDate: expected.holiPeak,
        totalDays: 2,
      });

      // Nowruz (3-day starting at vernal equinox Tehran noon rule)
      expect(getOccurrencesById(year, 'fest_nowruz')[0]).toMatchObject({
        startDate: expected.nowruzStart,
        peakDate: expected.nowruzStart,
        endDate: addDaysUtc(expected.nowruzStart, 2),
        totalDays: 3,
      });

      // Easter (4-day: Good Friday through Easter Monday, peaking Easter Sunday)
      expect(getOccurrencesById(year, 'fest_easter')[0]).toMatchObject({
        startDate: addDaysUtc(expected.easterSunday, -2),
        peakDate: expected.easterSunday,
        endDate: addDaysUtc(expected.easterSunday, 1),
        totalDays: 4,
      });

      // Eid al-Fitr (3-day) & Eid al-Adha (4-day)
      const fitrList = getOccurrencesById(year, 'fest_eid_al_fitr');
      expect(fitrList.map((o) => o.startDate)).toEqual([...expected.eidAlFitrStarts]);
      for (const fitr of fitrList) {
        expect(fitr.peakDate).toBe(fitr.startDate);
        expect(fitr.endDate).toBe(addDaysUtc(fitr.startDate, 2));
        expect(fitr.totalDays).toBe(3);
      }

      const adhaList = getOccurrencesById(year, 'fest_eid_al_adha');
      expect(adhaList.map((o) => o.startDate)).toEqual([...expected.eidAlAdhaStarts]);
      for (const adha of adhaList) {
        expect(adha.peakDate).toBe(adha.startDate);
        expect(adha.endDate).toBe(addDaysUtc(adha.startDate, 3));
        expect(adha.totalDays).toBe(4);
      }

      // Vesak, Dragon Boat, Mid-Autumn
      expect(getOccurrencesById(year, 'fest_vesak')[0]).toMatchObject({
        startDate: expected.vesak,
        peakDate: expected.vesak,
        endDate: expected.vesak,
        totalDays: 1,
      });
      expect(getOccurrencesById(year, 'fest_dragon_boat')[0]).toMatchObject({
        startDate: expected.dragonBoat,
        peakDate: expected.dragonBoat,
        endDate: expected.dragonBoat,
        totalDays: 1,
      });
      expect(getOccurrencesById(year, 'fest_mid_autumn')[0]).toMatchObject({
        startDate: expected.midAutumn,
        peakDate: expected.midAutumn,
        endDate: expected.midAutumn,
        totalDays: 1,
      });

      // Diwali (5-day centered on Lakshmi Puja peak)
      expect(getOccurrencesById(year, 'fest_diwali')[0]).toMatchObject({
        startDate: addDaysUtc(expected.diwaliPeak, -2),
        peakDate: expected.diwaliPeak,
        endDate: addDaysUtc(expected.diwaliPeak, 2),
        totalDays: 5,
      });

      // Hanukkah (8-day + eveDate = day1 - 1, including Dec->Jan cross-year spans)
      expect(getOccurrencesById(year, 'fest_hanukkah')[0]).toMatchObject({
        startDate: expected.hanukkahDay1,
        peakDate: expected.hanukkahDay1,
        endDate: addDaysUtc(expected.hanukkahDay1, 7),
        eveDate: addDaysUtc(expected.hanukkahDay1, -1),
        totalDays: 8,
      });

      // Thanksgiving (4th Thursday of November)
      expect(getOccurrencesById(year, 'fest_thanksgiving')[0]).toMatchObject({
        startDate: expected.thanksgiving,
        peakDate: expected.thanksgiving,
        endDate: expected.thanksgiving,
        totalDays: 1,
      });
    },
  );

  it('pinpoints critical CST-midnight Lunar New Year edge years (2027-02-06 and 2030-02-03)', () => {
    expect(getOccurrencesById(2027, 'fest_lunar_new_year')[0].startDate).toBe('2027-02-06');
    expect(getOccurrencesById(2027, 'fest_lantern_festival')[0].startDate).toBe('2027-02-20');
    expect(getOccurrencesById(2030, 'fest_lunar_new_year')[0].startDate).toBe('2030-02-03');
    expect(getOccurrencesById(2030, 'fest_lantern_festival')[0].startDate).toBe('2030-02-17');
  });

  it('handles Hanukkah Dec->Jan cross-year spans cleanly on January dates', () => {
    // 2024 Hanukkah: 2024-12-26 .. 2025-01-02
    const jan2 = getActiveFestivalsForDate('2025-01-02');
    expect(jan2).toHaveLength(1);
    expect(jan2[0]).toMatchObject({
      festivalId: 'fest_hanukkah',
      dayIndex: 8,
      totalDays: 8,
      isPeakDay: false,
    });
    expect(jan2[0].occurrence.year).toBe(2024);

    // 2035 Hanukkah: 2035-12-26 .. 2036-01-02
    const jan2_2036 = getActiveFestivalsForDate('2036-01-02');
    expect(jan2_2036.map((m) => m.festivalId)).toEqual(['fest_hanukkah']);
    expect(jan2_2036[0].occurrence.year).toBe(2035);
    expect(jan2_2036[0].dayIndex).toBe(8);
  });

  it('returns both January and December occurrences for 2033 double Eid al-Fitr', () => {
    const eid2033 = getOccurrencesById(2033, 'fest_eid_al_fitr');
    expect(eid2033).toHaveLength(2);
    expect(eid2033[0]).toMatchObject({
      festivalId: 'fest_eid_al_fitr',
      year: 2033,
      startDate: '2033-01-03',
      peakDate: '2033-01-03',
      endDate: '2033-01-05',
      totalDays: 3,
    });
    expect(eid2033[1]).toMatchObject({
      festivalId: 'fest_eid_al_fitr',
      year: 2033,
      startDate: '2033-12-23',
      peakDate: '2033-12-23',
      endDate: '2033-12-25',
      totalDays: 3,
    });

    // Both dates resolve as active Eid al-Fitr peaks, including Dec 24 overlap with Christmas Eve
    expect(getActiveFestivalsForDate('2033-01-03')[0]).toMatchObject({
      festivalId: 'fest_eid_al_fitr',
      dayIndex: 1,
      isPeakDay: true,
    });
    expect(getActiveFestivalsForDate('2033-12-23')[0]).toMatchObject({
      festivalId: 'fest_eid_al_fitr',
      dayIndex: 1,
      isPeakDay: true,
    });
    const dec24_2033 = getActiveFestivalsForDate('2033-12-24');
    expect(dec24_2033.map((m) => m.festivalId)).toEqual([
      'fest_christmas_day',
      'fest_eid_al_fitr',
      'fest_hanukkah',
    ]);
  });

  it('orders overlapping multi-festival dates deterministically by peak, narrow span, and day index', () => {
    // 2024-12-25: Christmas Day peak (Hanukkah 2024 begins Day 1 on Dec 26, eve is Dec 25)
    const dec25_2024 = getActiveFestivalsForDate('2024-12-25');
    expect(dec25_2024.map((m) => m.festivalId)).toEqual(['fest_christmas_day']);
    expect(dec25_2024[0]).toMatchObject({ isPeakDay: true, dayIndex: 2, totalDays: 3 });

    // 2024-12-26: Hanukkah Day 1 (peak) leads over Christmas Day 3 (non-peak)
    const dec26_2024 = getActiveFestivalsForDate('2024-12-26');
    expect(dec26_2024.map((m) => m.festivalId)).toEqual(['fest_hanukkah', 'fest_christmas_day']);
    expect(dec26_2024[0].isPeakDay).toBe(true);
    expect(dec26_2024[1].isPeakDay).toBe(false);

    // 2025-01-01: New Year's Day (single-day peak) leads over Hanukkah Day 7 (from 2024)
    const jan1_2025 = getActiveFestivalsForDate('2025-01-01');
    expect(jan1_2025.map((m) => m.festivalId)).toEqual(['fest_new_years_day', 'fest_hanukkah']);
    expect(jan1_2025[0]).toMatchObject({ isPeakDay: true, totalDays: 1, dayIndex: 1 });
    expect(jan1_2025[1]).toMatchObject({ isPeakDay: false, totalDays: 8, dayIndex: 7 });
    expect(jan1_2025[1].occurrence.year).toBe(2024);

    // 2027-12-25: Christmas Day (peak, 3 days) leads over Hanukkah Day 1 (peak, 8 days)
    const dec25_2027 = getActiveFestivalsForDate('2027-12-25');
    expect(dec25_2027.map((m) => m.festivalId)).toEqual(['fest_christmas_day', 'fest_hanukkah']);
    expect(dec25_2027[0].isPeakDay).toBe(true);
    expect(dec25_2027[1].isPeakDay).toBe(true);

    // 2029-02-14: Valentine's Day (peak, 1d) > Eid al-Fitr (peak, 3d) > Lunar New Year (Day 2, non-peak, 3d)
    const feb14_2029 = getActiveFestivalsForDate('2029-02-14');
    expect(feb14_2029.map((m) => m.festivalId)).toEqual([
      'fest_valentines_day',
      'fest_eid_al_fitr',
      'fest_lunar_new_year',
    ]);
    expect(feb14_2029[0]).toMatchObject({ isPeakDay: true, totalDays: 1, dayIndex: 1 });
    expect(feb14_2029[1]).toMatchObject({ isPeakDay: true, totalDays: 3, dayIndex: 1 });
    expect(feb14_2029[2]).toMatchObject({ isPeakDay: false, totalDays: 3, dayIndex: 2 });
  });

  it('finds upcoming festivals cleanly across year boundaries', () => {
    const upcoming = getUpcomingFestivals('2026-12-28', 4);
    expect(upcoming).toEqual([
      {
        festivalId: 'fest_new_years_eve',
        startDate: '2026-12-31',
        peakDate: '2026-12-31',
        daysUntil: 3,
      },
      {
        festivalId: 'fest_new_years_day',
        startDate: '2027-01-01',
        peakDate: '2027-01-01',
        daysUntil: 4,
      },
      {
        festivalId: 'fest_lunar_new_year',
        startDate: '2027-02-06',
        peakDate: '2027-02-06',
        daysUntil: 40,
      },
      {
        festivalId: 'fest_valentines_day',
        startDate: '2027-02-14',
        peakDate: '2027-02-14',
        daysUntil: 48,
      },
    ]);

    expect(getUpcomingFestivals('not-a-date', 3)).toEqual([]);
    expect(getUpcomingFestivals('2026-12-28', 0)).toEqual([]);
  });

  it.each([1999, 2019, 2037, 2050, 2099])(
    'computes valid fallback festival occurrences outside 2020–2036 for year %i',
    (year) => {
      const occurrences = getFestivalOccurrencesForYear(year);
      expect(occurrences.length).toBeGreaterThanOrEqual(21);

      // Every occurrence must have valid YYYY-MM-DD keys and startDate <= peakDate <= endDate
      for (const occ of occurrences) {
        expect(isValidDateKey(occ.startDate), `${year} ${occ.festivalId} startDate`).toBe(true);
        expect(isValidDateKey(occ.peakDate), `${year} ${occ.festivalId} peakDate`).toBe(true);
        expect(isValidDateKey(occ.endDate), `${year} ${occ.festivalId} endDate`).toBe(true);
        expect(occ.startDate <= occ.peakDate, `${year} ${occ.festivalId} start <= peak`).toBe(true);
        expect(occ.peakDate <= occ.endDate, `${year} ${occ.festivalId} peak <= end`).toBe(true);
        expect(occ.totalDays).toBeGreaterThanOrEqual(1);
        expect(occ.year).toBe(year);
        if (occ.eveDate !== undefined) {
          expect(isValidDateKey(occ.eveDate)).toBe(true);
          expect(occ.eveDate < occ.startDate).toBe(true);
        }
      }

      // Sanity-check key movable helper functions directly
      const easter = computeGregorianEasterDateKey(year);
      const orthodoxEaster = computeOrthodoxEasterDateKey(year);
      const nowruz = computeNowruzDateKey(year);
      const hanukkah = computeHanukkahDay1DateKey(year);
      const thanksgiving = computeThanksgivingDateKey(year);

      expect(isValidDateKey(easter)).toBe(true);
      expect(isValidDateKey(orthodoxEaster)).toBe(true);
      expect(isValidDateKey(nowruz)).toBe(true);
      expect(isValidDateKey(hanukkah)).toBe(true);
      expect(isValidDateKey(thanksgiving)).toBe(true);

      // Nowruz always lands in March 19–22; Thanksgiving always lands in November 22–28 on a Thursday
      expect(nowruz.startsWith(`${year}-03-`)).toBe(true);
      const [ty, tm, td] = thanksgiving.split('-').map(Number);
      expect(tm).toBe(11);
      expect(td).toBeGreaterThanOrEqual(22);
      expect(td).toBeLessThanOrEqual(28);
      expect(new Date(Date.UTC(ty, tm - 1, td)).getUTCDay()).toBe(4);

      // Lantern Festival is always exactly Lunar New Year + 14 days in fallback mode too
      const lny = occurrences.find((o) => o.festivalId === 'fest_lunar_new_year');
      const lantern = occurrences.find((o) => o.festivalId === 'fest_lantern_festival');
      expect(lny).toBeDefined();
      expect(lantern).toBeDefined();
      expect(lantern?.startDate).toBe(addDaysUtc(lny!.startDate, 14));
    },
  );
});
