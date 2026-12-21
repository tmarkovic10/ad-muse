"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import type { AspectRatio, Chat, Generation, Usage } from "@/lib/data/types";
import { ImageTile } from "@/components/ui/image-tile";
import { Pill } from "@/components/ui/pill";
import { Composer, type ComposerHandle } from "./composer";
import { formatClock } from "./format";
import type { PromptAction, PromptMode, SelectAction } from "./form-state";
import { MessageBubble } from "./message-bubble";
import { PreviewPanel } from "./preview-panel";
import { StudioPanel } from "./studio-panel";
import { useLiveAds } from "./use-live-ads";
import { VariationGrid } from "./variation-grid";

type StudioChatProps = {
  chat: Chat;
  usage: Usage;
  action: PromptAction;
  /** Makes one failed ad again. */
  retry: PromptAction;
  /** Saves the ad or version the user picked. */
  selectAd: SelectAction;
  setHeadline: PromptAction;
  extendAd: PromptAction;
};

function latestGeneration(chat: Chat): Generation | null {
  return chat.messages.findLast((m) => m.generation)?.generation ?? null;
}

/** A chat: the conversation with its variations, and the preview. */
export function StudioChat({ chat, usage, action, retry, selectAd, setHeadline, extendAd }: StudioChatProps) {
  const latest = latestGeneration(chat);
  const generations = chat.messages.flatMap((m) => (m.generation ? [m.generation] : []));
  useLiveAds(generations);

  // A pick shows at once and is saved. After that the server's choice shows, so a finished edit appears by itself.
  const [selectedId, showSelected] = useOptimistic(chat.selectedAssetId);
  const [, startSelecting] = useTransition();
  const [ratio, setRatio] = useState<AspectRatio>("4:5");
  const [resizeOpen, setResizeOpen] = useState(false);
  const [mode, setMode] = useState<PromptMode>("generate");
  const composer = useRef<ComposerHandle>(null);
  const scroller = useRef<HTMLOListElement>(null);

  // The preview shows the selected ad, the ads its original was made with, and its versions.
  const ads = generations.flatMap((g) => g.ads);
  const selectedAd = ads.find((ad) => ad.asset && ad.asset.id === selectedId) ?? null;
  const selected = selectedAd?.asset ?? null;
  const originalId = selectedAd?.originalId ?? null;
  const previewGeneration =
    (originalId && generations.find((g) => g.ads.some((ad) => ad.asset?.id === originalId))) || latest;
  const versions = originalId ? ads.filter((ad) => ad.originalId === originalId && ad.status !== "failed") : [];
  const target = selected ? { assetId: selected.id, name: selectedAd?.originalName ?? "this ad" } : null;

  // Open at the newest message, and follow new ones.
  useEffect(() => {
    const list = scroller.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chat.id, chat.messages.length]);

  function select(assetId: string) {
    startSelecting(async () => {
      showSelected(assetId);
      try {
        await selectAd(chat.id, assetId);
      } catch {
        // Offline: the saved choice comes back.
      }
    });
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

        {/* relative keeps the messages' sr-only labels inside the scroller. Without it they make the page scroll. */}
        <ol ref={scroller} className="relative flex min-h-0 flex-1 flex-col gap-5 py-5 lg:overflow-y-auto lg:pr-2">
          {chat.messages.map((message) => {
            const generation = message.generation;
            return (
              <MessageBubble key={message.id} role={message.role} text={message.text} sender={message.sender} label={message.label} time={formatClock(message.createdAt)}>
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
            mode={target ? mode : "generate"}
            onModeChange={setMode}
            target={target}
            onResize={openResize}
            usage={usage}
          />
        </div>
      </StudioPanel>

      <PreviewPanel
        generation={previewGeneration}
        selected={selectedAd}
        versions={versions}
        onSelect={select}
        ratio={ratio}
        onRatioChange={setRatio}
        resizeOpen={resizeOpen}
        onResizeOpenChange={setResizeOpen}
        onEdit={startEdit}
        setHeadline={setHeadline}
        extendAd={extendAd}
        className="max-md:order-first"
      />
    </div>
  );
}
