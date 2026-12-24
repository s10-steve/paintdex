"use client";

/**
 * The add-to-collection controls: two buttons, own and wishlist.
 *
 * Two presentations of one behaviour. `CollectionToggle` is the compact pair
 * overlaid on a browse card or an alternatives row; `CollectionButtons` is the
 * labelled version for a paint's own page, where there's room to say what the
 * current state is in words.
 *
 * Both render nothing at all when the collection is switched off — signed out,
 * unconfigured, or auth still resolving. That's deliberate over a disabled or
 * sign-in-prompting control: these appear hundreds at a time in the browse
 * grid, and hundreds of prompts to sign in would be the loudest thing on the
 * page.
 */
import { REVEAL } from "../reveal";
import { useCollection } from "./collection-provider";
import type { PaintStatus } from "@/lib/supabase/types";

/**
 * The one place each list is named — exported for `/my-paints`, whose own
 * move/remove buttons use the same glyphs and the same wording.
 *
 * Visible text and accessible name are built from the same strings, which is
 * the `facetLabel` lesson: a CSS `capitalize` or a separate `aria-label` string
 * lets the two drift, and a control that announces something other than what it
 * shows is worse than either alone.
 */
export const LISTS: Record<PaintStatus, { short: string; long: string; icon: string }> = {
  owned: { short: "Own", long: "paints you own", icon: "✓" },
  wishlist: { short: "Wishlist", long: "your wishlist", icon: "☆" },
};

/** What clicking a button will do, said as an action. */
function actionLabel(list: PaintStatus, active: boolean, paintName?: string): string {
  const subject = paintName ? `${paintName} ` : "";
  return active
    ? `Remove ${subject}from ${LISTS[list].long}`
    : `Add ${subject}to ${LISTS[list].long}`;
}

function useToggleHandlers(paintId: string) {
  const { statusOf, setStatus, remove } = useCollection();
  const status = statusOf(paintId);
  // Clicking the list a paint is already in takes it out — one control does add,
  // move and remove, so the compact version needs no third button.
  const press = (list: PaintStatus) =>
    status === list ? void remove(paintId) : void setStatus(paintId, list);
  return { status, press };
}

/**
 * How the compact toggle participates in the page.
 *
 * `focusable` is the normal control: a real tab stop with an accessible name.
 *
 * `pointer` exists for one caller — the search suggestions — where the row is a
 * `role="option"` inside a combobox listbox. ARIA forbids focusable descendants
 * there, *and* makes an option's children presentational, so an assistive
 * technology ignores these buttons' roles whatever we do. Rather than pretend
 * otherwise, that variant takes itself out of the tab order and marks itself
 * `aria-hidden`: a deliberate pointer-only shortcut, in the same spirit as the
 * bar tooltip in `scheme-bars`. Nothing is lost — the same paint can be added
 * from the browse grid, its own page, the alternatives list or the visualiser,
 * all fully keyboard-operable.
 */
export type ToggleInteraction = "focusable" | "pointer";

/**
 * Button size. `sm` is 24px, which is the floor rather than a taste call: WCAG
 * 2.5.8 sets 24×24 as the minimum target, and it's the same number the
 * alternatives plot's marks are sized to. Don't go below it.
 *
 * The visualiser uses `sm` throughout — its layer rows are dense, and a mixed
 * entry carries one toggle per ingredient.
 */
export type ToggleSize = "sm" | "md";

const SIZES: Record<ToggleSize, string> = {
  sm: "h-6 w-6 text-[11px]",
  md: "h-7 w-7 text-xs",
};

/**
 * The compact pair, for a browse card, an alternatives row or a suggestion.
 *
 * `stopPropagation` isn't decoration. On a card these sit *beside* the anchor,
 * so a click never reaches the link — but in the suggestions dropdown the row
 * itself has an `onMouseDown` that picks the paint and closes the list, and
 * without stopping propagation clicking ✓ would add the paint *and* navigate
 * away from the search.
 */
export function CollectionToggle({
  paintId,
  paintName,
  interactive = "focusable",
  size = "md",
  plain = false,
  reveal = false,
}: {
  paintId: string;
  /** Included in the accessible name, so a screen reader hears which paint. */
  paintName?: string;
  interactive?: ToggleInteraction;
  size?: ToggleSize;
  /**
   * No chip behind the pair. The chip is there to lift it off a swatch; in a
   * layer row it sits on the card, where it was one more box in a dense line.
   */
  plain?: boolean;
  /**
   * Wait for the surrounding `group/card` to be pointed at or focused. Only the
   * offer to add waits: a paint that's in a list always shows which one, because
   * hiding that would hide whether you already own it.
   */
  reveal?: boolean;
}) {
  const { enabled } = useCollection();
  const { status, press } = useToggleHandlers(paintId);

  if (!enabled) return null;

  const pointerOnly = interactive === "pointer";

  return (
    <span
      className={
        plain
          ? "flex"
          : `flex rounded-lg bg-card p-0.5 shadow-sm ring-1 ring-border ${reveal && !status ? REVEAL : ""}`
      }
      aria-hidden={pointerOnly || undefined}
    >
      {(Object.keys(LISTS) as PaintStatus[]).map((list) => {
        const active = status === list;
        // One string for the tooltip and the accessible name. Building them
        // separately is how they drift, and a control that announces something
        // other than what it shows is worse than either alone — the same reason
        // `facetLabel` exists.
        const label = actionLabel(list, active, paintName);
        const act = (e: { preventDefault: () => void; stopPropagation: () => void }) => {
          e.preventDefault();
          e.stopPropagation();
          press(list);
        };
        return (
          <button
            key={list}
            type="button"
            aria-pressed={active}
            aria-label={label}
            title={label}
            tabIndex={pointerOnly ? -1 : undefined}
            // In the dropdown the surrounding row acts on mousedown, and the
            // input's blur closes the list 120ms later — a click handler would
            // fire too late, on an element that has already gone.
            {...(pointerOnly ? { onMouseDown: act } : { onClick: act })}
            className={`flex ${SIZES[size]} items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              active
                ? "bg-primary/15 text-primary"
                : `text-muted-foreground hover:text-foreground ${plain ? "hover:bg-foreground/10" : "hover:bg-muted"} ${
                    // The other list's button, on a card already in one.
                    reveal && status
                      ? "hidden group-hover/card:flex group-focus-within/card:flex [@media(hover:none)]:flex"
                      : ""
                  }`
            }`}
          >
            <span aria-hidden>{LISTS[list].icon}</span>
          </button>
        );
      })}
    </span>
  );
}

/**
 * The labelled version for `/paints/[id]`, where there is room for words. The
 * filled-in button is the whole of the state: a line under it saying "In the
 * paints you own" only repeated it.
 */
export function CollectionButtons({ paintId }: { paintId: string }) {
  const { enabled } = useCollection();
  const { status, press } = useToggleHandlers(paintId);

  if (!enabled) return null;

  return (
    <div className="flex flex-none gap-2">
      {(Object.keys(LISTS) as PaintStatus[]).map((list) => {
        const active = status === list;
        const label = actionLabel(list, active);
        return (
          <button
            key={list}
            type="button"
            aria-pressed={active}
            aria-label={label}
            title={label}
            onClick={() => press(list)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              active
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-foreground hover:bg-muted"
            }`}
          >
            <span aria-hidden>{LISTS[list].icon}</span>
            {LISTS[list].short}
          </button>
        );
      })}
    </div>
  );
}
