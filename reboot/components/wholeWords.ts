import { Platform, type FlexStyle } from 'react-native';

/** Rough width of one bold character, as a share of its font size. */
const CHARACTER_WIDTH = 0.62;
/** Anything longer, such as a link, has to break somewhere and may not push the row apart. */
const LONGEST_WORD = 22;

/**
 * Sizes the text side of a wrapping row. It asks for its longest word and takes whatever is left,
 * so at large text the controls beside it move to a line of their own before a word is split.
 */
export function wholeWords({
  text,
  fontSize,
  fontScale,
  beside = 0,
}: {
  text: string;
  fontSize: number;
  fontScale: number;
  /** Width of anything that stays beside the text, such as an icon and its gap. */
  beside?: number;
}): FlexStyle {
  const longest = Math.max(...text.split(/\s+/).map((word) => word.length));
  let flexBasis: FlexStyle['flexBasis'] = 0;
  if (longest <= LONGEST_WORD) {
    flexBasis =
      Platform.OS === 'web'
        ? // Yoga has no such keyword; browsers measure the word themselves.
          ('min-content' as FlexStyle['flexBasis'])
        : Math.ceil(beside + longest * fontSize * fontScale * CHARACTER_WIDTH);
  }
  return { flexGrow: 1, flexShrink: 1, flexBasis, minWidth: 0 };
}

/** A name this short fits in four lines at ordinary size, so only large text can need more. */
const SHORT_NAME = 72;

/** Lines a name in a list may take: four, and as many as larger text makes of them. */
export function nameLines(text: string, fontScale: number): number | undefined {
  return text.length <= SHORT_NAME ? undefined : Math.ceil(4 * Math.max(1, fontScale));
}
