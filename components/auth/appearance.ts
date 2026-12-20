// Clerk's components, themed with our tokens (prompts/03-auth.md).
// Variables go on ClerkProvider and only point at tokens. Element classes go on each
// component, never on the provider, or they leak into the profile modal.

/** Colors, fonts and radius for every Clerk component, from app/globals.css. */
export const clerkVariables = {
  colorPrimary: "var(--color-ink)",
  colorPrimaryForeground: "var(--color-cream)",
  colorBackground: "var(--color-cream)",
  colorForeground: "var(--color-ink)",
  colorMutedForeground: "var(--color-ink-muted)",
  colorInput: "var(--color-cream)",
  colorInputForeground: "var(--color-ink)",
  colorNeutral: "var(--color-ink)",
  colorBorder: "var(--color-line)",
  colorDanger: "var(--color-danger)",
  colorSuccess: "var(--color-teal-deep)",
  colorRing: "var(--color-teal)",
  colorShadow: "transparent",
  fontFamily: "var(--font-sans)",
  fontFamilyButtons: "var(--font-sans)",
  fontSize: "1rem",
  borderRadius: "var(--radius-md)",
} as const;

/**
 * The form inside the sign in and sign up pages. Our page draws the heading, so
 * Clerk's header and card chrome are hidden and the form sits on the cream page.
 */
export const authFormAppearance = {
  options: {
    socialButtonsPlacement: "bottom",
    socialButtonsVariant: "blockButton",
  },
  elements: {
    rootBox: "w-full",
    // Clerk's card is 2 px wider than its box, and the box hides overflow: let it show,
    // or input borders, focus rings and the "Last used" badge are cut at the edges.
    cardBox: "w-full max-w-none overflow-visible rounded-none border-0 bg-transparent shadow-none",
    card: "w-full gap-6 rounded-none border-0 bg-transparent p-0 shadow-none",
    header: "hidden",
    main: "gap-6",
    form: "gap-4",
    formFieldRow: "gap-4",
    formFieldLabel: "font-sans text-sm font-medium text-ink",
    formFieldInput:
      "h-14 max-h-none rounded-full border border-line bg-cream px-6 text-base text-ink shadow-none placeholder:text-ink-muted",
    formFieldInputShowPasswordButton: "mr-3 text-ink [&_svg]:size-5",
    formFieldAction: "font-sans text-sm text-ink underline underline-offset-4",
    formButtonPrimary:
      "h-14 rounded-full bg-ink bg-none font-sans text-lg font-medium normal-case text-cream shadow-none hovered:bg-ink/85",
    buttonArrowIcon: "hidden",
    dividerRow: "gap-4",
    dividerLine: "bg-line-soft",
    dividerText: "font-mono text-sm uppercase tracking-label text-ink-muted",
    socialButtons: "gap-3",
    socialButtonsBlockButton:
      "h-13 rounded-full border border-ink/80 bg-transparent shadow-none hovered:bg-sand",
    socialButtonsBlockButtonText: "font-sans text-base font-medium text-ink",
    footer: "bg-none bg-transparent",
    footerAction: "items-center justify-center gap-3",
    footerActionText: "font-sans text-base text-ink-muted",
    footerActionLink: "rounded-full bg-mint px-4 py-1.5 font-sans text-base font-medium text-ink no-underline hovered:bg-mint/70",
    identityPreview: "rounded-full border-line",
    otpCodeFieldInputs: "overflow-visible py-1",
    otpCodeFieldInput: "size-12 max-h-none rounded-md border border-line bg-cream text-lg text-ink",
    lastAuthenticationStrategyBadge: "rounded-full border border-line bg-mint px-2 font-mono text-xs text-ink shadow-none",
    alert: "rounded-md",
  },
} as const;

/** The account menu: a bare avatar trigger, our type in the popover. */
export const accountMenuAppearance = {
  elements: {
    rootBox: "flex",
    userButtonTrigger: "rounded-full focus:shadow-none focus-visible:shadow-glow",
    userButtonPopoverCard: "rounded-lg border border-line shadow-none",
    userButtonPopoverActionButton: "font-sans text-ink",
  },
} as const;
