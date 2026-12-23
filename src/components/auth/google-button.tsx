"use client";

/**
 * Google's own sign-in button, rendered by Google Identity Services into a node
 * we hand it. The header has one, and so do the signed-out profile pages.
 *
 * Google mutates the DOM inside that node, so it's hidden (`hidden`) rather than
 * unmounted by a caller that needs to put something in its place. Its iframe is
 * out of CSS's reach, so dark mode means rendering it again with the matching
 * `theme`. `gsi-host` is what the one rule we *can* apply to that iframe hangs
 * off — see "Google sign-in button" in `globals.css`.
 */
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { useAuth } from "./auth-provider";

export function GoogleButton({
  hidden = false,
  shorten = false,
}: {
  hidden?: boolean;
  /** "Sign in" alone on a phone, where the full pill doesn't fit the header. */
  shorten?: boolean;
}) {
  const { googleEnabled, gisReady } = useAuth();
  const { resolvedTheme } = useTheme();
  const [narrow, setNarrow] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shorten) return;
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [shorten]);

  useEffect(() => {
    if (!gisReady || hidden || !ref.current || !window.google) return;
    // Cleared first so we never stack multiple buttons.
    ref.current.innerHTML = "";
    window.google.accounts.id.renderButton(ref.current, {
      type: "standard",
      theme: resolvedTheme === "dark" ? "filled_black" : "outline",
      size: "large",
      shape: "pill",
      // (The icon-only variant rendered blank.)
      text: narrow ? "signin" : "signin_with",
      logo_alignment: "left",
    });
  }, [gisReady, hidden, resolvedTheme, narrow]);

  if (!googleEnabled) return null;
  return (
    <div ref={ref} className={hidden ? "gsi-host hidden" : "gsi-host"} aria-hidden={hidden} />
  );
}
