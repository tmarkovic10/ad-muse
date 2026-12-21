"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Chat, Generation } from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { ImageTile } from "@/components/ui/image-tile";
import { Pill } from "@/components/ui/pill";
import { Composer, type ComposerHandle } from "./composer";
import { formatClock } from "./format";
import { initialPromptState, type AspectRatio, type PromptAction } from "./form-state";
import { MessageBubble } from "./message-bubble";
import { PreviewPanel } from "./preview-panel";
import { StudioPanel } from "./studio-panel";
import { VariationGrid } from "./variation-grid";

type StudioChatProps = {
  chat: Chat;
  action: PromptAction;
  /** Called when the user picks a variation. The database version saves it here. */
  onSelectAsset?: (assetId: string) => void;
};

function latestGeneration(chat: Chat): Generation | null {
  return chat.messages.findLast((m) => m.generation)?.generation ?? null;
}

/** A chat: the conversation with its variations, and the preview. */
export function StudioChat({ chat, action, onSelectAsset }: StudioChatProps) {
  const latest = latestGeneration(chat);
  const [selectedId, setSelectedId] = useState(chat.selectedAssetId ?? latest?.assets[0]?.id ?? null);
  const [ratio, setRatio] = useState<AspectRatio>("4:5");
  const [resizeOpen, setResizeOpen] = useState(false);
  const [mode, setMode] = useState<"generate" | "edit">("generate");
  const composer = useRef<ComposerHandle>(null);
  const scroller = useRef<HTMLOListElement>(null);

  // The preview shows the generation that holds the selected ad, or the latest one.
  const holder = chat.messages.find((m) => m.generation?.assets.some((a) => a.id === selectedId))?.generation ?? null;
  const previewGeneration = holder ?? latest;
  const selected = holder?.assets.find((a) => a.id === selectedId) ?? null;

  // Open at the newest message.
  useEffect(() => {
    const list = scroller.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chat.id]);

  function select(assetId: string) {
    setSelectedId(assetId);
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

        <ol ref={scroller} className="flex min-h-0 flex-1 flex-col gap-5 py-5 lg:overflow-y-auto lg:pr-2">
          {chat.messages.map((message, index) => {
            const generation = message.generation;
            const prompt = chat.messages.slice(0, index).findLast((m) => m.role === "user")?.text ?? "";
            return (
              <MessageBubble key={message.id} role={message.role} text={message.text} time={formatClock(message.createdAt)}>
                {message.photo ? (
                  <ImageTile src={message.photo.url} alt={message.photo.alt} sizes="160px" className="size-40" />
                ) : null}
                {generation ? (
                  <div className="flex flex-col gap-3">
                    <VariationGrid
                      generation={generation}
                      selectedAssetId={selected?.id}
                      onSelect={select}
                      className="max-w-md"
                    />
                    {generation.status === "failed" ? <RetryButton chatId={chat.id} prompt={prompt} action={action} /> : null}
                  </div>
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

/** Sends a failed generation's prompt again. */
function RetryButton({ chatId, prompt, action }: { chatId: string; prompt: string; action: PromptAction }) {
  const [state, formAction, pending] = useActionState(action, initialPromptState);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="chatId" value={chatId} />
      <input type="hidden" name="prompt" value={prompt} />
      <Button
        type="submit"
        name="mode"
        value="generate"
        variant="secondary"
        size="sm"
        loading={pending}
        icon={<RotateCcw aria-hidden strokeWidth={1.75} className="size-4" />}
      >
        Retry
      </Button>
      {state.status === "error" ? (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
