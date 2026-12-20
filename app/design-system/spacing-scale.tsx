// The 8pt spacing steps. Drawn at 1.6x, as in the design, so the small steps stay visible.
const STEPS = [8, 16, 24, 32, 48];
const SCALE = 1.6;

export function SpacingScale() {
  return (
    <div className="flex items-end justify-between gap-3 px-1">
      {STEPS.map((step) => (
        <div key={step} className="flex flex-col items-center gap-3">
          <span
            aria-hidden
            className="block rounded-sm bg-mint"
            style={{ width: step * SCALE, height: step * SCALE }}
          />
          <span className="font-sans text-sm">{step}</span>
        </div>
      ))}
    </div>
  );
}
