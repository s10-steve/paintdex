"use client";

import { useRef } from "react";
import { useDisclosure } from "@/hooks/use-disclosure";
import { ExportIcon, ImportIcon, ListIcon, MoreIcon, PlusIcon } from "./icons";
import { BAR_ICON_BUTTON, MENU_ITEM, MENU_PANEL } from "./menu";

/**
 * The scheme bar's overflow, and `/my-paints`': the thing as a file, in and out.
 *
 * "New scheme" is here only without an account, where there is no switcher to
 * hold it, and it is the same act as the old "Reset": the browser keeps one
 * document, so starting another replaces it.
 */
export function MoreMenu({
  onImportFile,
  accept = "application/json,.json",
  onImportList,
  onExport,
  onNew,
}: {
  /** Left out when there's nothing to do it with, like exporting an empty list. */
  onImportFile?: (file: File) => void;
  /** What "Import file" lets you choose. */
  accept?: string;
  /** `/my-paints` only: the list importer, for paints typed, pasted or in a CSV. */
  onImportList?: () => void;
  onExport?: () => void;
  onNew?: () => void;
}) {
  const { open, dismiss, rootRef, buttonProps, panelProps } = useDisclosure();
  // Outside the panel, which unmounts before the file dialog answers.
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div ref={rootRef} className="relative flex-none">
      <button
        {...buttonProps}
        aria-label="More actions"
        title="More actions"
        className={`${BAR_ICON_BUTTON} border border-border`}
      >
        <MoreIcon />
      </button>
      {open && (
        <div {...panelProps} className={`${MENU_PANEL} right-0 w-[180px]`}>
          {onNew && (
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
          )}
          {onImportFile && (
            <button
              type="button"
              onClick={() => {
                dismiss();
                fileRef.current?.click();
              }}
              className={MENU_ITEM}
            >
              <ImportIcon />
              Import file
            </button>
          )}
          {onImportList && (
            <button
              type="button"
              onClick={() => {
                dismiss();
                onImportList();
              }}
              className={MENU_ITEM}
            >
              <ListIcon />
              Import list or CSV
            </button>
          )}
          {onExport && (
            <button
              type="button"
              onClick={() => {
                dismiss();
                onExport();
              }}
              className={MENU_ITEM}
            >
              <ExportIcon />
              Export file
            </button>
          )}
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportFile?.(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}
