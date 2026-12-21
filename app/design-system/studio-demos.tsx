import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { AdTile } from "@/components/studio/ad-tile";
import { ChatListItem } from "@/components/studio/chat-list-item";
import type { DeleteChatState, PromptFormState } from "@/components/studio/form-state";
import { ChatSidebar } from "@/components/studio/chat-sidebar";
import { ExtendForm } from "@/components/studio/extend-form";
import { HeadlineForm } from "@/components/studio/headline-form";
import { MessageBubble } from "@/components/studio/message-bubble";
import { UsageNotice } from "@/components/studio/usage-notice";
import { VariationGrid } from "@/components/studio/variation-grid";
import { VersionRow } from "@/components/studio/version-row";
import type { Asset } from "@/lib/data/types";
import { PLANS } from "@/lib/plans";
import { placeholders } from "./placeholders";

const perfume: Asset = {
  id: "demo-perfume",
  url: placeholders.perfume,
  alt: "Perfume ad (sample photo)",
  width: 1122,
  height: 1402,
};

const generated = { action: "generate", headline: null, pictures: null, fill: null, originalId: perfume.id, originalName: "Ad 1" } as const;

const statuses = [
  { status: "queued", label: "waiting" },
  { status: "running", label: "generating" },
  { status: "succeeded", label: "done" },
  { status: "failed", label: "failed" },
] as const;

function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-2">
      {children}
      <span className="font-mono text-xs uppercase text-ink-muted">{label}</span>
    </div>
  );
}

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 border-t border-line-soft py-5 first:border-t-0 first:pt-0 md:grid-cols-[10rem_minmax(0,1fr)]">
      <h3 className="font-display text-lg font-semibold uppercase">{name}</h3>
      <div className="flex flex-wrap items-start gap-x-5 gap-y-4">{children}</div>
    </div>
  );
}

/** Does nothing, so the forms can show here. */
async function idleDelete(): Promise<DeleteChatState> {
  "use server";
  return { status: "idle" };
}

async function idle(): Promise<PromptFormState> {
  "use server";
  return { status: "idle" };
}

/** The studio's pieces in every state, for checking them at rest. */
export function StudioDemos() {
  const now = new Date("2026-12-20T12:00:00Z");
  return (
    <Panel title="Studio" id="studio">
      <Row name="Ad tile">
        {statuses.map(({ status, label }) => (
          <Cell key={status} label={label}>
            <AdTile status={status} asset={perfume} className="size-32" />
          </Cell>
        ))}
        <Cell label="done, selected">
          <AdTile status="succeeded" asset={perfume} selected className="size-32" />
        </Cell>
      </Row>

      <Row name="Ad, large">
        {statuses.map(({ status, label }) => (
          <Cell key={status} label={label}>
            <AdTile status={status} asset={perfume} size="large" sizes="200px" className="aspect-[4/5] w-48" />
          </Cell>
        ))}
      </Row>

      <Row name="Ads, mixed">
        <VariationGrid
          className="w-full max-w-md"
          selectedAssetId={perfume.id}
          retry={idle}
          generation={{
            id: "demo-mixed",
            status: "succeeded",
            ads: [
              { id: "demo-ad-1", status: "succeeded", asset: perfume, error: null, ...generated },
              { id: "demo-ad-2", status: "failed", asset: null, error: "This one took too long. Try again.", ...generated },
            ],
          }}
        />
      </Row>

      <Row name="Versions">
        <VersionRow
          selectedAssetId="demo-version"
          versions={[
            { id: "demo-v1", status: "succeeded", asset: perfume, error: null, ...generated },
            { id: "demo-v2", status: "succeeded", asset: { ...perfume, id: "demo-version" }, error: null, ...generated, action: "background" },
            { id: "demo-v3", status: "running", asset: null, error: null, ...generated, action: "remove" },
          ]}
        />
      </Row>

      <Row name="Headline">
        <Cell label="empty">
          <div className="w-80 max-w-full">
            <HeadlineForm assetId={perfume.id} headline={null} action={idle} />
          </div>
        </Cell>
        <Cell label="saved">
          <div className="w-80 max-w-full">
            <HeadlineForm assetId={perfume.id} headline="Glow, bottled" action={idle} />
          </div>
        </Cell>
      </Row>

      <Row name="16:9">
        <Cell label="not made yet">
          <ExtendForm assetId={perfume.id} error={null} action={idle} />
        </Cell>
        <Cell label="being made">
          <AdTile status="running" size="large" className="aspect-video w-64" />
        </Cell>
        <Cell label="failed">
          <ExtendForm assetId={perfume.id} error="This one took too long. Try again." action={idle} />
        </Cell>
      </Row>

      <Row name="Chat row">
        <ul className="w-80 max-w-full">
          <ChatListItem
            chat={{ id: "demo-1", title: "Perfume Campaign", thumbnailUrl: placeholders.perfume, updatedAt: now, canDelete: true, deleting: false }}
            deleteChat={idleDelete}
            time="10:24"
            active
          />
        </ul>
        <ul className="w-80 max-w-full">
          <ChatListItem
            chat={{ id: "demo-2", title: "Sneaker Launch", thumbnailUrl: placeholders.sneaker, updatedAt: now, canDelete: true, deleting: true }}
            deleteChat={idleDelete}
            time="Oct 26"
          />
        </ul>
        <ul className="w-80 max-w-full">
          <ChatListItem chat={{ id: "demo-3", title: "No photo yet", thumbnailUrl: null, updatedAt: now, canDelete: false, deleting: false }} deleteChat={idleDelete} time="Oct 20" />
        </ul>
      </Row>

      <Row name="Messages">
        <ol className="flex w-full max-w-xl flex-col gap-5">
          <MessageBubble role="user" text="Create a luxury perfume campaign for our new fragrance." time="10:24" />
          <MessageBubble role="user" label="Background · Ad 2" text="A marble table at sunset." time="10:27" />
          <MessageBubble role="user" sender={{ name: "You", initials: "TM" }} text="Warmer light on the second one." time="10:28" />
          <MessageBubble role="user" sender={{ name: "Ana Ruiz", initials: "AR" }} label="Remove · Ad 1" text="The cup." time="10:29" />
          <MessageBubble role="user" sender={{ name: "a.very.long.address@studio-example.com", initials: "A" }} text="Try a plain background." time="10:30" />
          <MessageBubble role="assistant" text="Perfect. Here are 3 ad concepts for your perfume." time="10:25" />
        </ol>
      </Row>

      <Row name="Sidebar, empty">
        <div className="h-64 w-80 max-w-full">
          <ChatSidebar chats={[]} deleteChat={idleDelete} now={now} />
        </div>
        <div className="h-64 w-80 max-w-full">
          <ChatSidebar chats={[]} deleteChat={idleDelete} now={now} team />
        </div>
        <div className="h-64 w-80 max-w-full">
          <ChatSidebar chats={[]} deleteChat={idleDelete} hidden={3} now={now} />
        </div>
      </Row>

      <Row name="Out of generations">
        {(["free", "pro", "team", "unpaid"] as const).map((plan) => {
          const { generations: limit, variations } = PLANS[plan];
          return (
            <div key={plan} className="w-80 max-w-full">
              <UsageNotice usage={{ plan, used: limit, limit, left: 0, maxVariations: variations }} cost={2} />
            </div>
          );
        })}
      </Row>
    </Panel>
  );
}
