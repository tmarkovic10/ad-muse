import { Suspense, cache } from "react";
import { AppHeader } from "@/components/app-header";
import { AccountPanel } from "@/components/profile/account-panel";
import { RefreshOnChange } from "@/components/profile/clerk-window";
import { DeleteAccount } from "@/components/profile/delete-account";
import { Person, Portrait } from "@/components/profile/person";
import { CurrentPlan, UsageCard } from "@/components/profile/plan-cards";
import { ProfileMenu } from "@/components/profile/profile-menu";
import { DetailsSkeleton, MenuSkeleton, PortraitSkeleton } from "@/components/profile/skeletons";
import { formatReset } from "@/components/studio/format";
import { HeaderSkeleton } from "@/components/studio/skeletons";
import { Barcode } from "@/components/ui/barcode";
import { CornerFrame } from "@/components/ui/corner-frame";
import { Glow } from "@/components/ui/glow";
import { readBillingDate, readProfile, readTeamName } from "@/lib/account/clerk";
import { isLeaving, planTeams, type TeamPlan } from "@/lib/account/delete";
import { requireWorkspace } from "@/lib/auth";
import type { PaidPlan } from "@/lib/billing";
import { getUsage } from "@/lib/data/studio";
import { deleteMyAccount } from "./actions";

export const metadata = { title: "Profile · AdMuse" };

/** Deleting an account waits for Cloudinary and Clerk. */
export const maxDuration = 120;

// The frame is static. Each part that reads the session starts with requireWorkspace(), behind its own Suspense.

const loadProfile = cache(readProfile);

type Workspace = Awaited<ReturnType<typeof requireWorkspace>>;

const inTeam = ({ userId, workspaceId }: Workspace) => workspaceId !== userId;

/** Who may buy or cancel the open plan: the person, or a team's admin. Clerk checks it again. */
const mayBuy = (caller: Workspace) => !inTeam(caller) || caller.isAdmin;

function managedPlan(caller: Workspace): PaidPlan | null {
  const { plan } = caller;
  return mayBuy(caller) && (plan === "pro" || plan === "team") ? plan : null;
}

async function Header() {
  return <AppHeader caller={await requireWorkspace()} />;
}

async function SidePortrait() {
  const { userId } = await requireWorkspace();
  const profile = await loadProfile(userId);
  return profile ? <Portrait profile={profile} /> : <PortraitSkeleton />;
}

async function Menu() {
  return <ProfileMenu manage={managedPlan(await requireWorkspace())} />;
}

async function Details() {
  const caller = await requireWorkspace();
  const team = inTeam(caller);
  const paid = caller.plan === "pro" || caller.plan === "team";
  const [profile, usage, billing, teamName] = await Promise.all([
    loadProfile(caller.userId),
    getUsage(caller),
    paid ? readBillingDate(caller.workspaceId) : null,
    team ? readTeamName(caller.workspaceId) : null,
  ]);
  // Deleted a moment ago, and being signed out.
  if (!profile) return <DetailsSkeleton />;
  return (
    <div className="flex flex-col gap-6">
      <RefreshOnChange />
      <Person profile={profile} />
      <CurrentPlan
        plan={caller.plan}
        account={team ? (teamName ?? "Your team") : "Personal"}
        billing={billing}
        manage={managedPlan(caller)}
        mayBuy={mayBuy(caller)}
      />
      <UsageCard usage={usage} reset={formatReset(new Date())} team={team} />
      <AccountPanel profile={profile} />
    </div>
  );
}

const names = (teams: TeamPlan[]) => new Intl.ListFormat("en").format(teams.map((team) => team.name));

/** Whether they pay for Pro is only known while their personal account is open. */
function proLine(caller: Workspace): string[] {
  if (inTeam(caller)) return ["If you pay for Pro, it ends now, with no refund."];
  return caller.plan === "pro" ? ["Your Pro plan ends now, with no refund."] : [];
}

/** What deleting does, for this person. A line is left out when it doesn't apply. */
function effectsOf(caller: Workspace, teams: TeamPlan[]): string[] {
  const kept = teams.filter((team) => team.fate !== "deleted");
  return [
    "Your personal chats, photos and ads are deleted for good.",
    ...proLine(caller),
    ...teams.flatMap((team) => {
      if (team.fate === "deleted") return [`The team ${team.name} is deleted with its chats and any plan it has, because you are its only member.`];
      if (team.fate === "handed_over") return [`${team.next.name} becomes the admin of ${team.name}, because you are its only one. If it has a plan, that stops renewing.`];
      return [];
    }),
    ...(kept.length > 0 ? [`Chats you wrote in ${names(kept)} stay with the team.`] : []),
  ];
}

async function Danger() {
  const caller = await requireWorkspace();
  const { userId } = caller;
  const [leaving, teams] = await Promise.all([
    isLeaving(userId),
    planTeams(userId).catch((error: unknown) => {
      console.error("Couldn't read someone's teams:", error instanceof Error ? error.message : "unknown error");
      return null;
    }),
  ]);
  return (
    <section aria-labelledby="delete-title" className="rounded-xl border border-danger p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="min-w-0 max-w-lg">
          <h2 id="delete-title" className="font-display text-h2 font-bold">
            {leaving ? "Your account isn't fully deleted yet" : "Delete account"}
          </h2>
          <p className="mt-1 text-sm">
            {leaving
              ? "Something didn't finish. You can't make new ads until it does. Trying again carries on where it stopped."
              : "Removes your personal chats and images, your plan and your sign in."}
          </p>
        </div>
        {teams ? (
          <DeleteAccount leaving={leaving} effects={effectsOf(caller, teams)} action={deleteMyAccount} />
        ) : (
          <p className="text-sm text-ink-muted">Couldn&apos;t check your teams. Reload the page to delete your account.</p>
        )}
      </div>
    </section>
  );
}

/** /profile: who they are, the open account's plan and usage, and Clerk's windows (prompts/12-profile.md). */
export default function ProfilePage() {
  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 p-4 md:p-6 lg:gap-10">
      <Suspense fallback={<HeaderSkeleton />}>
        <Header />
      </Suspense>

      {/* Two columns from lg. On phones the columns dissolve: details, then the menu, then Delete account last. */}
      <main className="gap-x-10 gap-y-8 px-1 max-lg:flex max-lg:flex-col lg:grid lg:grid-cols-[minmax(0,30%)_minmax(0,1fr)] lg:px-6">
        <div className="min-w-0 max-lg:contents lg:flex lg:flex-col lg:gap-8">
          <div className="max-lg:hidden">
            <Suspense fallback={<PortraitSkeleton />}>
              <SidePortrait />
            </Suspense>
          </div>
          <CornerFrame className="p-5 max-lg:order-2">
            <Suspense fallback={<MenuSkeleton />}>
              <Menu />
            </Suspense>
          </CornerFrame>
        </div>

        <div className="min-w-0 max-lg:contents lg:flex lg:flex-col lg:gap-8">
          <div className="relative min-w-0 max-lg:order-1">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-8 h-64 overflow-hidden max-lg:hidden">
              <span className="absolute right-6 top-32 size-104 rounded-full border border-line-soft" />
              <Glow className="right-32 top-28 h-8 w-56" />
            </div>
            <Barcode orientation="vertical" className="absolute right-3 top-3 h-40 w-4 overflow-hidden opacity-40 max-lg:hidden" />
            <span aria-hidden className="absolute -right-1 -top-1 size-6 rounded-tr-sm border-r-2 border-t-2 border-ink max-lg:hidden" />

            <div className="relative mb-9">
              <h1 className="font-display text-h1">My Profile</h1>
              <p className="mt-3">Manage your account and subscription</p>
            </div>
            <Suspense fallback={<DetailsSkeleton />}>
              <Details />
            </Suspense>
          </div>

          <div className="min-w-0 max-lg:order-3">
            <Suspense fallback={<div aria-hidden className="h-28 animate-pulse rounded-xl bg-sand" />}>
              <Danger />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  );
}
