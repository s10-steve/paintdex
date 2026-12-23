/**
 * For a row or card's actions: hidden until its `group/card` ancestor is pointed
 * at or holds the focus, and always there where nothing can hover.
 *
 * Opacity, not `display`, so the buttons stay in the Tab order. Only for
 * actions: anything that says what state a thing is in has to stay visible.
 */
export const REVEAL =
  "opacity-0 transition-opacity group-hover/card:opacity-100 group-focus-within/card:opacity-100 [@media(hover:none)]:opacity-100";
