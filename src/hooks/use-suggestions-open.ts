"use client";

/**
 * Whether a search box's suggestion list is open, for the three comboboxes that
 * have one: the browse search, the homepage search and the visualiser's paint
 * picker.
 *
 * Losing focus closes the list after a short delay, so a click (mousedown) on a
 * suggestion registers first. That timer has to be cancellable, which is the
 * whole reason this is a hook: each box used to start its own and forget it, so
 * clicking away and straight back closed the list that had just reopened, and a
 * box removed in the meantime still had its state set. The second one failed CI
 * at random, when the timer outlived the test that started it.
 *
 * Every explicit open or close cancels a pending one — the latest intent wins.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const CLOSE_DELAY_MS = 120;

export function useSuggestionsOpen() {
  const [open, setOpenState] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const setOpen = useCallback(
    (next: boolean) => {
      cancel();
      setOpenState(next);
    },
    [cancel],
  );

  /** For the input's `onBlur`. */
  const closeSoon = useCallback(() => {
    cancel();
    timer.current = setTimeout(() => {
      timer.current = null;
      setOpenState(false);
    }, CLOSE_DELAY_MS);
  }, [cancel]);

  return { open, setOpen, closeSoon };
}
