// What a headline can be, and how large it is drawn (prompts/09-headline-resize-download.md).
// Cloudinary doesn't refuse what it can't draw: a letter Space Grotesk lacks becomes a box, and a
// word wider than the label disappears. So both are ruled out here, before anything is saved.

export const HEADLINE_LIMIT = 80;

/** The width the text wraps at, on images 1024 px and wider. */
export const HEADLINE_WIDTH = 800;

/** Latin letters, with Romanian and Vietnamese, digits and common punctuation: what the font can draw. */
const DRAWABLE = /^[ -~\u00A1-\u00AC\u00AE-\u017F\u01A0\u01A1\u01AF\u01B0\u0218-\u021B\u1EA0-\u1EF9\u2013\u2014\u2018\u2019\u201C-\u201E\u2022\u2026\u20AC\u2122]*$/;

/** Text sizes, from the shortest headline to the longest. */
const STEPS = [
  { upTo: 24, size: 88 },
  { upTo: 48, size: 72 },
  { upTo: HEADLINE_LIMIT, size: 56 },
];
const SMALLEST = 40;

/** A little more than the widest letters of each kind take, in ems. */
const letterWidth = (letter: string) => (/[\p{Ll}0-9.,'’!:;-]/u.test(letter) && !/[mwæœŵ]/.test(letter) ? 0.68 : 1);

/** The largest size at which the longest word still fits the label. */
function fittingSize(headline: string): number {
  const widest = Math.max(...headline.split(" ").map((word) => Array.from(word).reduce((sum, l) => sum + letterWidth(l), 0)));
  return Math.floor(HEADLINE_WIDTH / widest);
}

export function headlineSize(headline: string): number {
  const step = STEPS.find(({ upTo }) => headline.length <= upTo) ?? STEPS[STEPS.length - 1]!;
  return Math.min(step.size, fittingSize(headline));
}

export type HeadlineCheck = { ok: true; headline: string | null } | { ok: false; message: string };

/** One clean line, or null to remove the headline. */
export function checkHeadline(text: string): HeadlineCheck {
  const headline = text.normalize("NFC").replace(/\s+/g, " ").trim();
  if (!headline) return { ok: true, headline: null };
  if (Array.from(headline).length > HEADLINE_LIMIT) return { ok: false, message: `Keep it under ${HEADLINE_LIMIT} characters.` };
  if (!DRAWABLE.test(headline)) return { ok: false, message: "Use Latin letters, numbers and punctuation. Emoji and other alphabets can't be drawn yet." };
  if (fittingSize(headline) < SMALLEST) return { ok: false, message: "One word is too long to fit. Shorten it or add a space." };
  return { ok: true, headline };
}
