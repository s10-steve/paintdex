"use client";

/**
 * The app's one notice format: a red box pinned to the bottom-centre of the
 * viewport.
 *
 * Errors used to render wherever their state happened to live, which is how the
 * "deleted on another device" notice ended up inside the signed-in-only "My
 * schemes" card — set by a hook that runs regardless of whether that card is on
 * screen, so on a scrolled page it was announced to nobody. Fixed positioning
 * decouples where a message is *owned* from where it is *seen*.
 *
 * Presentational only, and deliberately not a toast provider. Every caller
 * already owns the state (`use-scheme-sync` has `notice`, `schemes-manager` has
 * `error`), so a context would add plumbing to a static site and buy nothing.
 * The trade-off is that two banners from two owners would stack on top of each
 * other; nothing renders two at once today (the visualiser shows its conflict
 * in place of its notice, not on top of it).
 */

export type AlertTone = "error" | "warning";

export function AlertBanner({
  message,
  tone = "error",
  onDismiss,
  actions,
}: {
  message: string;
  /**
   * How it's announced, and only that: `error` is assertive (`role="alert"`),
   * `warning` is polite (`role="status"`) — it waits for a pause rather than
   * cutting in, which is right for "something changed on another device" and is
   * what the prior inline markup did.
   *
   * Both tones are styled the same, deliberately: a red box pinned to the bottom
   * of the page is the format that was asked for, including for the
   * deleted-elsewhere notice. So this parameter buys announcement semantics, not
   * appearance — if a genuinely lower-key look is ever wanted, that's a new tone
   * with its own colours rather than a reinterpretation of this one.
   */
  tone?: AlertTone;
  onDismiss?: () => void;
  /**
   * Choices, for a notice that needs a decision rather than an acknowledgement
   * (the visualiser's save conflict). Rendered as a row of buttons under the
   * message; a banner with actions usually has no `onDismiss`, because
   * dismissing it would leave the question unanswered.
   */
  actions?: { label: string; onClick: () => void }[];
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      // No portal: `layout.tsx` puts no transformed ancestor between here and
      // the body, so `fixed` already escapes the page flow, and a portal would
      // cost a mount effect for nothing.
      className="fixed bottom-6 left-1/2 z-50 flex max-w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 items-start gap-2 rounded-lg border border-red-500/40 bg-red-50 px-4 py-3 text-sm text-red-700 shadow-lg dark:bg-red-950 dark:text-red-300"
    >
      <span aria-hidden className="leading-tight">
        ⚠️
      </span>
      <div className="min-w-0 flex-1">
        <p>{message}</p>
        {actions?.length ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={a.onClick}
                className="rounded-md border border-red-500/40 bg-white/60 px-2.5 py-1 font-medium text-red-800 transition-colors hover:bg-red-500/10 dark:bg-red-900/40 dark:text-red-200"
              >
                {a.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="flex-none rounded-md px-1.5 py-0.5 text-red-700/70 transition-colors hover:bg-red-500/10 hover:text-red-700 dark:text-red-300/70 dark:hover:text-red-300"
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}
