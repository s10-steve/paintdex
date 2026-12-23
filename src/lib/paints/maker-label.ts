/**
 * "Vallejo 70.867" — the maker, and the product code when we have one.
 *
 * Makers rename paints but keep the code, so it's what you search a shop for.
 * It sits straight after the maker rather than at the end of the line because
 * these lines truncate: this way a narrow row loses the range, not the code.
 *
 * Dependency-free on purpose: `scheme/types.ts` imports it.
 */
export const makerLabel = (p: { brand: string; code?: string | null }): string =>
  p.code ? `${p.brand} ${p.code}` : p.brand;
