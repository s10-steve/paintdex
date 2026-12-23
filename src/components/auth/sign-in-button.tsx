"use client";

/**
 * Header auth control. Signed out, it shows the official Google Identity
 * Services button (rendered from our own origin, so the consent screen is
 * branded to paintdex.app); signed in, an account menu.
 *
 * The Google button is merely hidden when signed in, never unmounted, with the
 * avatar as a separate sibling — `google-button` says why.
 */
import { useEffect, useState } from "react";
import { useAuth } from "./auth-provider";
import { GoogleButton } from "./google-button";
import { useDisclosure } from "@/hooks/use-disclosure";

export function SignInButton() {
  const { configured, user, loading, signOut } = useAuth();
  const [mounted, setMounted] = useState(false);
  const { open, close, rootRef, buttonProps, panelProps } = useDisclosure();

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);

  // Accounts unavailable, or before the first client-side session check.
  if (!configured || !mounted || loading) {
    return <span className="h-10 w-10" aria-hidden="true" />;
  }

  const label = user?.email ?? "Account";
  const initial = (label[0] ?? "?").toUpperCase();

  return (
    <div className="flex items-center">
      <GoogleButton hidden={Boolean(user)} shorten />

      {/* Account menu, shown when signed in. */}
      {user && (
        <div className="relative" ref={rootRef}>
          <button
            {...buttonProps}
            // The visible text is just an initial, which is no name at all.
            aria-label={`Account: ${label}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            title={label}
          >
            {initial}
          </button>
          {open && (
            <div
              {...panelProps}
              className="absolute right-0 z-40 mt-2 w-56 rounded-md border border-border bg-card p-1 shadow-lg"
            >
              <p className="truncate px-3 py-2 text-xs text-muted-foreground" title={label}>
                {label}
              </p>
              <button
                type="button"
                onClick={() => {
                  close();
                  void signOut();
                }}
                className="block w-full rounded-sm px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-muted"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
