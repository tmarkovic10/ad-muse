"use client";

import { useEffect, useRef, useState } from "react";
import type { Chat, Generation } from "@/lib/data/types";
import { ImageTile } from "@/components/ui/image-tile";
import { Pill } from "@/components/ui/pill";
import { Composer, type ComposerHandle } from "./composer";
import { formatClock } from "./format";
import type { AspectRatio, PromptAction } from "./form-state";
import { MessageBubble } from "./message-bubble";
import { PreviewPanel } from "./preview-panel";
import { StudioPanel } from "./studio-panel";
import { useLiveAds } from "./use-live-ads";
import { VariationGrid } from "./variation-grid";

type StudioChatProps = {
  chat: Chat;
  action: PromptAction;
  /** Makes one failed ad again. */
  retry: PromptAction;
  /** Called when the user picks a variation. The database version saves it here. */
  onSelectAsset?: (assetId: string) => void;
};

function latestGeneration(chat: Chat): Generation | null {
  return chat.messages.findLast((m) => m.generation)?.generation ?? null;
}

/** A chat: the conversation with its variations, and the preview. */
export function StudioChat({ chat, action, retry, onSelectAsset }: StudioChatProps) {
  const latest = latestGeneration(chat);
  const generations = chat.messages.flatMap((m) => (m.generation ? [m.generation] : []));
  useLiveAds(generations);

  // The user's pick lasts until the next prompt. Otherwise the server's choice shows, so a new ad appears by itself.
  const [pick, setPick] = useState<{ assetId: string; during: string | undefined } | null>(null);
  const picked = pick && pick.during === latest?.id ? pick.assetId : null;
  const selectedId = picked ?? chat.selectedAssetId;
  const [ratio, setRatio] = useState<AspectRatio>("4:5");
  const [resizeOpen, setResizeOpen] = useState(false);
  const [mode, setMode] = useState<"generate" | "edit">("generate");
  const composer = useRef<ComposerHandle>(null);
  const scroller = useRef<HTMLOListElement>(null);

  // The preview shows the generation that holds the selected ad, or the latest one.
  const holder = generations.find((g) => g.ads.some((ad) => ad.asset && ad.asset.id === selectedId)) ?? null;
  const previewGeneration = holder ?? latest;
  const selected = holder?.ads.find((ad) => ad.asset?.id === selectedId)?.asset ?? null;

  // Open at the newest message, and follow new ones.
  useEffect(() => {
    const list = scroller.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chat.id, chat.messages.length]);

  function select(assetId: string) {
    setPick({ assetId, during: latest?.id });
    onSelectAsset?.(assetId);
  }

  function openResize() {
    setResizeOpen(true);
    requestAnimationFrame(() =>
      document.getElementById("resize-options")?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
    );
  }

  function startEdit() {
    setMode("edit");
    composer.current?.focus();
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:h-full lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <StudioPanel aria-label={chat.title} className="lg:h-full">
        <div className="flex items-center justify-between gap-3">
          <Pill variant="credits">AI product ad generator</Pill>
        </div>
        <h1 className="sr-only">{chat.title}</h1>
        <p aria-live="polite" className="sr-only">
          {chat.messages.findLast((m) => m.generation)?.text}
        </p>

        <ol ref={scroller} className="flex min-h-0 flex-1 flex-col gap-5 py-5 lg:overflow-y-auto lg:pr-2">
          {chat.messages.map((message) => {
            const generation = message.generation;
            return (
              <MessageBubble key={message.id} role={message.role} text={message.text} time={formatClock(message.createdAt)}>
                {message.photo ? (
                  <ImageTile src={message.photo.url} alt={message.photo.alt} sizes="160px" className="size-40" />
                ) : null}
                {generation ? (
                  <VariationGrid
                    generation={generation}
                    selectedAssetId={selected?.id}
                    onSelect={select}
                    retry={retry}
                    className="max-w-md"
                  />
                ) : null}
              </MessageBubble>
            );
          })}
        </ol>

        <div className="sticky bottom-0 -mx-3 border-t border-line-soft bg-cream px-3 pb-1 pt-4 md:-mx-4 md:px-4 lg:static lg:mx-0 lg:border-t-0 lg:px-0 lg:pt-0">
          <Composer
            ref={composer}
            chatId={chat.id}
            action={action}
            mode={mode}
            onModeChange={setMode}
            onResize={openResize}
          />
        </div>
      </StudioPanel>

      <PreviewPanel
        generation={previewGeneration}
        selected={selected}
        onSelect={select}
        ratio={ratio}
        onRatioChange={setRatio}
        resizeOpen={resizeOpen}
        onResizeOpenChange={setResizeOpen}
        onEdit={startEdit}
        className="max-md:order-first"
      />
    </div>
  );
}
