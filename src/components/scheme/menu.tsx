/**
 * Shared looks for the scheme bar's three drop-downs (switch, share, more).
 * Class strings rather than wrapper components: behaviour is `useDisclosure`,
 * so all they have in common is how they look. They are disclosures of ordinary
 * buttons, not ARIA menus; that hook says why.
 */
export const MENU_PANEL =
  "absolute top-full z-20 mt-1.5 rounded-xl border border-border bg-card p-1.5 shadow-xl";

export const MENU_ITEM =
  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent";

export const MENU_DIVIDER = "my-1.5 border-t border-border";

/** A square icon button in the bar. */
export const BAR_ICON_BUTTON =
  "inline-flex h-9 w-9 flex-none items-center justify-center rounded-lg transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
