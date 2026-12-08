import { isValidDateKey, toDateKey } from '@/lib/time';
import type { TodoPriority } from '@/core/db/types';

export type QuickCaptureParseOptions = {
  /** Injectable "now" for deterministic tests. */
  now?: Date;
};

export type QuickCaptureParseResult = {
  /** Remaining text after stripping recognized tokens. */
  title: string;
  dueDateKey: string | null;
  priority: TodoPriority;
};

const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

const AMBIGUOUS_WEEKDAY_ABBREVIATIONS = new Set(['sun', 'wed', 'sat']);

const WEEKDAY_QUALIFIER_PHRASE =
  `(?:on\\s+(?:(?:the|this)\\s+coming\\s+|next\\s+|this\\s+|coming\\s+)?` +
  `|(?:the|this)\\s+coming\\s+|next\\s+|this\\s+|coming\\s+)`;

const LEAD = `(^|[\\s,;:]+)`;
const TAIL = `(?:[.,!?;:]+(?=\\s|$)|\\s|$)`;

function nextWeekdayKey(targetDow: number, today: Date): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let addDays = (targetDow - d.getDay() + 7) % 7;
  if (addDays === 0) addDays = 7;
  d.setDate(d.getDate() + addDays);
  return toDateKey(d);
}

/**
 * Lightweight natural-language parsing for quick capture. Pure function.
 *
 * Recognized tokens:
 * - Due dates: "today", "tomorrow", weekday names ("friday", "on fri", and
 *   bare unambiguous abbreviations like "fri" and "mon"; `sun`/`wed`/`sat`
 *   require the "on" qualifier), and explicit `YYYY-MM-DD`.
 * - Priority: trailing/leading `!urgent` / `!low`, or the bare word "urgent".
 */
export function parseQuickCapture(
  rawInput: string,
  options: QuickCaptureParseOptions = {},
): QuickCaptureParseResult {
  const now = options.now ?? new Date();
  let text = rawInput.trim();
  let dueDateKey: string | null = null;
  let priority: TodoPriority = 'normal';

  const urgentPattern = new RegExp(`${LEAD}!?urgent${TAIL}`, 'i');
  const urgentToken = urgentPattern.exec(text);
  if (urgentToken) {
    priority = 'urgent';
    text = text.replace(urgentToken[0], ' ');
  }
  const lowPattern = new RegExp(`${LEAD}!low${TAIL}`, 'i');
  const lowToken = lowPattern.exec(text);
  if (lowToken) {
    priority = 'low';
    text = text.replace(lowToken[0], ' ');
  }

  const dateToken = new RegExp(`${LEAD}(\\d{4}-\\d{2}-\\d{2})${TAIL}`).exec(text);
  if (dateToken && isValidDateKey(dateToken[2])) {
    dueDateKey = dateToken[2];
    text = text.replace(dateToken[0], ' ');
  }

  if (dueDateKey === null) {
    const todayPattern = new RegExp(`${LEAD}(today|tod)${TAIL}`, 'i');
    const tomorrowPattern = new RegExp(`${LEAD}(tomorrow|tmr|tmrw)${TAIL}`, 'i');
    if (todayPattern.test(text)) {
      dueDateKey = toDateKey(now);
      text = text.replace(todayPattern, ' ');
    } else if (tomorrowPattern.test(text)) {
      const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      t.setDate(t.getDate() + 1);
      dueDateKey = toDateKey(t);
      text = text.replace(tomorrowPattern, ' ');
    } else {
      for (let i = 0; i < WEEKDAYS.length; i++) {
        const fullName = WEEKDAYS[i];
        const abbreviation = fullName.slice(0, 3);
        const patterns = [
          new RegExp(`${LEAD}(?:${WEEKDAY_QUALIFIER_PHRASE})?${fullName}${TAIL}`, 'i'),
          AMBIGUOUS_WEEKDAY_ABBREVIATIONS.has(abbreviation)
            ? new RegExp(`${LEAD}${WEEKDAY_QUALIFIER_PHRASE}${abbreviation}${TAIL}`, 'i')
            : new RegExp(`${LEAD}(?:${WEEKDAY_QUALIFIER_PHRASE})?${abbreviation}${TAIL}`, 'i'),
        ];
        const pattern = patterns.find((candidate) => candidate.test(text));
        if (pattern) {
          dueDateKey = nextWeekdayKey(i, now);
          text = text.replace(pattern, ' ');
          break;
        }
      }
    }
  }

  return {
    title: text.replace(/\s+/g, ' ').trim(),
    dueDateKey,
    priority,
  };
}
