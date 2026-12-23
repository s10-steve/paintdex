"use client";

import { useEffect, useRef } from "react";
import { useDisclosure } from "@/hooks/use-disclosure";
import { shareUrl } from "@/lib/scheme/share";
import type { SchemeRow } from "@/lib/supabase/types";
import { ImageIcon, LinkIcon, ShareIcon } from "./icons";
import { MENU_DIVIDER, MENU_ITEM, MENU_PANEL } from "./menu";

/**
 * The scheme bar's Share button: a shareable image, and a public link.
 *
 * Always there, signed in or not: the image studio works entirely in the
 * browser off the local scheme, so gating it on an account would hide it from
 * exactly the people most likely to try it. The link half is what needs a saved
 * row, and says so.
 */
export function ShareMenu({
  activeRow,
  signedIn,
  canMakeImage,
  hasImage,
  shareBusy,
  copied,
  onOpenStudio,
  onTogglePublished,
  onCopyLink,
}: {
  activeRow: SchemeRow | null;
  signedIn: boolean;
  /** False for an empty scheme: there'd be nothing on the poster. */
  canMakeImage: boolean;
  /**
   * Whether this scheme already has a photo, in the account or in this browser.
   * Only changes the verb: "Create" promises a blank studio, and opening one
   * with your model already in it is a small surprise every time.
   */
  hasImage: boolean;
  shareBusy: boolean;
  copied: boolean;
  onOpenStudio: () => void;
  onTogglePublished: () => void;
  onCopyLink: () => void;
}) {
  const { open, dismiss, rootRef, buttonProps, panelProps } = useDisclosure();
  const slug = activeRow?.is_public ? activeRow.share_slug : null;

  // Publishing swaps "Create public link" for the link itself, taking the
  // focused button with it. Copying is what comes next, so focus goes there.
  const copyRef = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (slug && asked.current) copyRef.current?.focus();
    asked.current = false;
  }, [slug]);

  return (
    <div ref={rootRef} className="relative flex-none">
      <button
        {...buttonProps}
        // An emptied scheme can still be public, and has to be stoppable.
        disabled={!canMakeImage && !slug}
        className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ShareIcon />
        Share
      </button>
      {open && (
        <div
          {...panelProps}
          className={`${MENU_PANEL} right-0 w-[320px] max-w-[calc(100vw-2rem)]`}
        >
          <button
            type="button"
            disabled={!canMakeImage}
            onClick={() => {
              // Before the studio mounts: it gives focus back to whatever had it.
              dismiss();
              onOpenStudio();
            }}
            className={MENU_ITEM}
          >
            <ImageIcon />
            {hasImage ? "Edit image" : "Create image"}
          </button>
          <div className={MENU_DIVIDER} />
          {slug ? (
            <>
              <div className="flex items-center gap-2.5 px-2.5 py-2 text-[13.5px]">
                <LinkIcon />
                <span className="flex-1">Public link</span>
                <span className="text-xs text-green-700 dark:text-green-400">On</span>
              </div>
              <div className="flex gap-1.5 px-2.5 pb-1.5">
                <input
                  readOnly
                  aria-label="Share link"
                  value={shareUrl(window.location.origin, slug)}
                  onFocus={(e) => e.target.select()}
                  className="h-9 min-w-0 flex-1 truncate rounded-lg border border-input bg-background px-2.5 text-[12.5px] outline-none focus:border-primary"
                />
                <button
                  ref={copyRef}
                  type="button"
                  onClick={onCopyLink}
                  className="h-9 flex-none rounded-lg bg-primary px-3 text-[13px] font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                >
                  {copied ? "Copied!" : "Copy link"}
                </button>
              </div>
              <button
                type="button"
                onClick={onTogglePublished}
                disabled={shareBusy}
                className={`${MENU_ITEM} text-muted-foreground`}
              >
                Stop sharing
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                asked.current = true;
                onTogglePublished();
              }}
              disabled={!activeRow || shareBusy}
              className={MENU_ITEM}
            >
              <LinkIcon />
              {activeRow || signedIn ? "Create public link" : "Sign in to create a public link"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
