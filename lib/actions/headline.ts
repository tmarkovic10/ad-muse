// What a headline can be, and how large it is drawn (prompts/09-headline-resize-download.md).
// Cloudinary doesn't refuse what it can't draw: a letter Space Grotesk lacks becomes a box, and a
// word wider than its line disappears. So both are ruled out here, before anything is saved.

export const HEADLINE_LIMIT = 80;

/** Latin letters, with Romanian and Vietnamese, digits and common punctuation: what the font can draw. */
const DRAWABLE = /^[ -~\u00A1-\u00AC\u00AE-\u017F\u01A0\u01A1\u01AF\u01B0\u0218-\u021B\u1EA0-\u1EF9\u2013\u2014\u2018\u2019\u201C-\u201E\u2022\u2026\u20AC\u2122]*$/;

/** Text sizes in px, tried from the largest. */
const SIZES = [88, 72, 60, 48, 40];
const MOST_LINES = 2;
/** Space beside the text, and above and below it. */
const MARGIN = 64;
const PADDING = 52;
const LINE_HEIGHT = 1.3;
/** The narrowest image a headline goes under. */
const NARROWEST = 1024;

/** At least as wide as Space Grotesk Bold draws each letter, in ems. */
function letterWidth(letter: string): number {
  const base = letter.normalize("NFD")[0]!;
  if (/[ iljI.,'’‘!:;|]/.test(base)) return 0.36;
  if (/[a-z0-9]/.test(base) && !/[mw]/.test(base)) return 0.66;
  if (/[A-Z]/.test(base) && !/[MW]/.test(base)) return 0.76;
  return 1;
}

const textWidth = (text: string) => Array.from(text).reduce((sum, letter) => sum + letterWidth(letter), 0);

/** How many lines the text takes, or null when a word is wider than a line and would disappear. */
function countLines(headline: string, size: number, wrap: number): number | null {
  let lines = 1;
  let used = 0;
  for (const word of headline.split(" ")) {
    const width = textWidth(word) * size;
    if (width > wrap) return null;
    const next = used === 0 ? width : used + letterWidth(" ") * size + width;
    if (next > wrap) {
      lines++;
      used = width;
    } else used = next;
  }
  return lines;
}

export type HeadlineLayout = { size: number; wrap: number; band: number };

/** The text size and the height of the band under an image of this width. Null when it can't fit. */
export function headlineLayout(headline: string, imageWidth: number): HeadlineLayout | null {
  const wrap = imageWidth - 2 * MARGIN;
  const fits = SIZES.map((size) => ({ size, lines: countLines(headline, size, wrap) }));
  const best = fits.find(({ lines }) => lines !== null && lines <= MOST_LINES) ?? fits[fits.length - 1]!;
  if (best.lines === null) return null;
  // Even, so the text can be centered in the band on a whole pixel.
  return { size: best.size, wrap, band: 2 * Math.ceil((best.lines * best.size * LINE_HEIGHT) / 2 + PADDING) };
}

export type HeadlineCheck = { ok: true; headline: string | null } | { ok: false; message: string };

/** One clean line, or null to remove the headline. */
export function checkHeadline(text: string): HeadlineCheck {
  const headline = text.normalize("NFC").replace(/\s+/g, " ").trim();
  if (!headline) return { ok: true, headline: null };
  if (Array.from(headline).length > HEADLINE_LIMIT) return { ok: false, message: `Keep it under ${HEADLINE_LIMIT} characters.` };
  if (!DRAWABLE.test(headline)) return { ok: false, message: "Use Latin letters, numbers and punctuation. Emoji and other alphabets can't be drawn yet." };
  if (!headlineLayout(headline, NARROWEST)) return { ok: false, message: "One word is too long to fit. Shorten it or add a space." };
  return { ok: true, headline };
}
