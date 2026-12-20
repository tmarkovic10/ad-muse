"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { focusRing, cx } from "./cx";
import { Input, type InputProps } from "./input";

/** A password field with a show and hide toggle. */
export function PasswordInput(props: Omit<InputProps, "type" | "icon" | "trailing">) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      {...props}
      type={visible ? "text" : "password"}
      icon={<Lock aria-hidden strokeWidth={1.75} />}
      trailing={
        <button
          type="button"
          aria-label="Show password"
          aria-pressed={visible}
          disabled={props.disabled}
          onClick={() => setVisible((v) => !v)}
          className={cx("-mr-1 rounded-sm p-1 transition hovered:bg-sand", focusRing)}
        >
          {visible ? <EyeOff aria-hidden strokeWidth={1.75} /> : <Eye aria-hidden strokeWidth={1.75} />}
        </button>
      }
    />
  );
}
