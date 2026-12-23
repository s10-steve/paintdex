"use client";

import Link from "next/link";
import { useDisclosure } from "@/hooks/use-disclosure";
import type { SchemeRow } from "@/lib/supabase/types";
import { CheckIcon, ChevronIcon, PlusIcon } from "./icons";
import { BAR_ICON_BUTTON, MENU_DIVIDER, MENU_ITEM, MENU_PANEL } from "./menu";

/**
 * The signed-in scheme switcher: a chevron beside the scheme's name, opening
 * the list of saved schemes, "New scheme" and the way to `/my-schemes`.
 *
 * Presentational: every piece of state and every action belongs to
 * `useSchemeSync`, which the visualiser wires in.
 */
export function SchemePicker({
  savedSchemes,
  activeSchemeId,
  onSelect,
  onNew,
}: {
  savedSchemes: SchemeRow[];
  activeSchemeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
}) {
  const { open, dismiss, rootRef, buttonProps, panelProps } = useDisclosure();
  return (
    <div ref={rootRef} className="relative flex-none">
      <button
        {...buttonProps}
        aria-label="Switch scheme"
        title="Switch scheme"
        className={BAR_ICON_BUTTON}
      >
        <ChevronIcon />
      </button>
      {open && (
        <div {...panelProps} className={`${MENU_PANEL} right-0 w-[270px] sm:left-0 sm:right-auto`}>
          {savedSchemes.length > 0 && (
            <>
              <ul aria-label="My schemes" className="max-h-72 overflow-y-auto">
                {savedSchemes.map((r) => {
                  const active = r.id === activeSchemeId;
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        aria-current={active || undefined}
                        onClick={() => {
                          dismiss();
                          if (!active) onSelect(r.id);
                        }}
                        className={`${MENU_ITEM} ${active ? "bg-muted" : ""}`}
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {r.title || "Untitled scheme"}
                        </span>
                        {active && <CheckIcon />}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className={MENU_DIVIDER} />
            </>
          )}
          <button
            type="button"
            onClick={() => {
              dismiss();
              onNew();
            }}
            className={MENU_ITEM}
          >
            <PlusIcon />
            New scheme
          </button>
          <Link href="/my-schemes" className={MENU_ITEM}>
            Manage schemes
          </Link>
        </div>
      )}
    </div>
  );
}
