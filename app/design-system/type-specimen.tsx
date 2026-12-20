function Caption({ children }: { children: React.ReactNode }) {
  return <span className="mt-1 block text-xs text-ink-muted">{children}</span>;
}

/** The typography card body: the specimen, the font notes and the scale. */
export function TypeSpecimen() {
  return (
    <div className="grid items-center gap-6 md:grid-cols-[auto_1fr_auto] md:gap-0">
      <p aria-hidden className="font-display text-specimen md:pr-5">
        Aa
      </p>

      <div className="flex flex-col gap-8 md:border-x md:border-line md:px-5 md:py-1">
        <div>
          <p className="text-base whitespace-nowrap">
            <span className="font-semibold">Space Grotesk</span> (Display)
          </p>
          <p className="text-xs">Bold for headlines and key sections</p>
        </div>
        <div>
          <p className="text-base whitespace-nowrap">
            <span className="font-semibold">Inter</span> (Body)
          </p>
          <p className="text-xs">Clean, readable, and versatile for UI and content</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 md:pl-6">
        <div>
          <p className="font-display text-h2 font-bold uppercase md:text-h1 md:leading-none">H1 Headline</p>
          <Caption>48 / Bold</Caption>
        </div>
        <div>
          <p className="font-display text-h2 uppercase">H2 Subhead</p>
          <Caption>24 / Semibold</Caption>
        </div>
        <div>
          <p className="text-body">Body Text</p>
          <Caption>16 / Regular</Caption>
        </div>
      </div>
    </div>
  );
}
