import Image from "next/image";
import type { ReactNode } from "react";
import { Link2, Lock, Mail } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import type { Profile } from "@/lib/account/clerk";
import { ClerkWindow } from "./clerk-window";

const icon = { "aria-hidden": true, strokeWidth: 1.75, className: "size-6 shrink-0" } as const;

function Row({ icon, label, children, action }: { icon: ReactNode; label: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1 py-3 md:min-h-14 md:grid-cols-[1.5rem_minmax(0,0.7fr)_minmax(0,1fr)_5.5rem] md:py-2">
      {icon}
      <dt className="font-medium">{label}</dt>
      <dd className="min-w-0 wrap-anywhere max-md:col-span-2 max-md:col-start-2 max-md:row-start-2">{children}</dd>
      {action ? <dd className="justify-self-end max-md:col-start-3 max-md:row-start-1">{action}</dd> : null}
    </div>
  );
}

/** How they sign in. Clerk owns all of it, so every change happens in its window. */
export function AccountPanel({ profile }: { profile: Profile }) {
  return (
    <section aria-labelledby="account-title">
      <h2 id="account-title" className="mb-4 font-display text-h2 font-bold">
        Account
      </h2>
      <Panel variant="outlined">
        <dl className="-my-3 divide-y divide-line-soft">
          <Row icon={<Mail {...icon} />} label="Email">
            {profile.email}
          </Row>
          <Row
            icon={<Lock {...icon} />}
            label="Password"
            action={
              <ClerkWindow page="/security" className={buttonClasses({ variant: "secondary", size: "sm" })}>
                {profile.hasPassword ? "Change" : "Set"}
                <span className="sr-only"> password</span>
              </ClerkWindow>
            }
          >
            {profile.hasPassword ? (
              <>
                <span aria-hidden className="tracking-widest">••••••••</span>
                <span className="sr-only">Set</span>
              </>
            ) : (
              <span className="text-ink-muted">Not set</span>
            )}
          </Row>
          <Row icon={<Link2 {...icon} />} label="Connected accounts">
            {profile.connected.length === 0 ? (
              <span className="text-ink-muted">None</span>
            ) : (
              <span className="flex flex-wrap gap-2">
                {profile.connected.map(({ id, name }) => (
                  <span key={id} className="inline-flex h-9 items-center gap-3 rounded-full border border-line px-5">
                    {name === "Google" ? <Image src="/google.svg" alt="" width={20} height={20} unoptimized /> : null}
                    {name}
                  </span>
                ))}
              </span>
            )}
          </Row>
        </dl>
      </Panel>
    </section>
  );
}
