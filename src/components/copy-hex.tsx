"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "./scheme/icons";

export function CopyHex({ hex }: { hex: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(hex);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // Clipboard unavailable (e.g. insecure context) — ignore.
        }
      }}
      // It sits on the paint's own colour, so it brings its own backing.
      className="inline-flex h-8 items-center gap-2 rounded-lg bg-black/60 px-2.5 text-[13px] text-white transition-colors hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      aria-label={`Copy hex ${hex}`}
      title={`Copy hex ${hex}`}
    >
      <span className="font-mono">{hex}</span>
      {copied ? <CheckIcon /> : <CopyIcon />}
      <span role="status" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </button>
  );
}
