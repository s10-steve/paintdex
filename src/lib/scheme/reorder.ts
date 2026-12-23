/** The arithmetic behind dragging a row up and down a list. Pure: no DOM. */

/** Where a row sits, in any one vertical coordinate system. */
export interface RowBox {
  top: number;
  height: number;
}

/**
 * The index a row dragged `dy` pixels would land at if dropped now.
 *
 * It takes a neighbour's place once its leading edge crosses that neighbour's
 * middle. Comparing middles instead would leave a short row unable to pass a
 * tall one (an open mix) until it was most of the way past it.
 */
export function dropIndex(rows: RowBox[], from: number, dy: number): number {
  const top = rows[from].top + dy;
  const bottom = top + rows[from].height;
  let to = from;
  for (let i = from + 1; i < rows.length && bottom > rows[i].top + rows[i].height / 2; i++) to = i;
  if (to !== from) return to;
  for (let i = from - 1; i >= 0 && top < rows[i].top + rows[i].height / 2; i--) to = i;
  return to;
}

/**
 * Move the item with `id` to `index` (clamped to the list), returning a new
 * array, or the original one when nothing moves.
 */
export function moveTo<T extends { id: string }>(items: T[], id: string, index: number): T[] {
  const from = items.findIndex((it) => it.id === id);
  const to = Math.min(Math.max(index, 0), items.length - 1);
  if (from < 0 || from === to) return items;
  const next = items.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
