const pulse = "animate-pulse bg-sand";

/** Stands in for the large picture. */
export function PortraitSkeleton() {
  return (
    <div aria-hidden className="p-5">
      <div className={`${pulse} aspect-5/6 w-full rounded-lg`} />
    </div>
  );
}

/** Stands in for the menu's four rows. */
export function MenuSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className={`${pulse} h-12 rounded-md`} />
      ))}
    </div>
  );
}

/** Stands in for the details, plan, usage and account. */
export function DetailsSkeleton() {
  return (
    <div role="status" aria-label="Loading your profile" className="flex flex-col gap-6">
      <div className="flex items-center gap-9">
        <div className={`${pulse} size-20 rounded-xl md:size-31`} />
        <div className="flex flex-1 flex-col gap-3">
          <div className={`${pulse} h-7 w-48 max-w-full rounded-sm`} />
          <div className={`${pulse} h-4 w-56 max-w-full rounded-sm`} />
        </div>
      </div>
      <div className={`${pulse} h-32 rounded-xl`} />
      <div className={`${pulse} h-32 rounded-xl`} />
      <div className={`${pulse} h-48 rounded-xl`} />
    </div>
  );
}
