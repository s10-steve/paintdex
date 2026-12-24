/**
 * Swap the address bar's query string without navigating.
 *
 * `history.replaceState`, never `router.replace`, which is a no-op on a
 * statically-generated page that was hard-loaded with query params.
 */
export function replaceQuery(
  params: URLSearchParams,
  pathname: string = window.location.pathname,
): void {
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
}

/** Drop one param: a deep link that has been handled mustn't fire on a reload. */
export function stripParam(name: string): void {
  const params = new URLSearchParams(window.location.search);
  params.delete(name);
  replaceQuery(params);
}
