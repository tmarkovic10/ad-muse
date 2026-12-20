"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";

/** The favorite toggle, so the pressed state can be tried on the page. */
export function FavoriteDemo({ initial = false }: { initial?: boolean }) {
  const [pressed, setPressed] = useState(initial);
  return (
    <IconButton
      label="Favorite"
      icon={<Heart strokeWidth={1.75} />}
      pressed={pressed}
      onClick={() => setPressed((p) => !p)}
    />
  );
}
