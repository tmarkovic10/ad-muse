/** Joins class names, skipping empty ones. */
export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/** The shared keyboard focus ring: 2px teal with a cream gap. */
export const focusRing =
  "outline-none focused:ring-2 focused:ring-teal focused:ring-offset-2 focused:ring-offset-cream";

/** Shared disabled look for interactive elements. */
export const disabledLook = "disabled:cursor-not-allowed disabled:opacity-50";
