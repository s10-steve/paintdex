/**
 * @vitest-environment jsdom
 *
 * The one place in the app where a bug destroys user data: what the visualiser
 * does with the editor's current scheme when a user signs in.
 *
 * The *decision* is pure and covered in `scheme.test.ts` (`planSignInScheme`).
 * These tests cover the *wiring* around it, which no pure test can reach:
 *
 * - a scheme built while signed out is adopted as a NEW row, and the editor
 *   keeps showing it rather than being overwritten by a saved scheme;
 * - `skipSaveRef` suppresses the debounced autosave immediately after a
 *   programmatic load, so we don't write back what we just fetched;
 * - signing out drops the server state and leaves the localStorage path intact.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act, cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import type { SchemeRow } from "@/lib/supabase/types";
import { emptyScheme, type Scheme } from "@/lib/scheme/types";
import { toExportShape } from "@/lib/scheme/io";
import { canonicalScheme } from "@/lib/scheme/sync";

const STORE = "paintdex-scheme-v1";

/* ---- mocks ------------------------------------------------------------- */

// The auth session, driven per-test. `useAuth` is read on every render, so
// flipping this and re-rendering is how we simulate sign-in / sign-out.
let currentUser: { id: string } | null = null;

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    configured: true,
    googleEnabled: true,
    gisReady: true,
    session: currentUser ? {} : null,
    user: currentUser,
    loading: false,
    signOut: async () => {},
  }),
}));

// Never fetch the catalogue in tests; the paint picker isn't under test here.
vi.mock("@/hooks/use-browse-index", () => ({
  useBrowseIndex: () => ({ paints: [], loadError: false, loading: false }),
}));

const listSchemes = vi.fn<(userId: string) => Promise<SchemeRow[]>>();
const createScheme = vi.fn();
const updateScheme = vi.fn();
/** What a refused save reads back: the row as it now stands, or null if gone. */
const fetchScheme = vi.fn<(id: string) => Promise<SchemeRow | null>>();
const publishScheme = vi.fn<(id: string, slug: string) => Promise<string>>();

/**
 * Stands in for the data layer's marker class, and *is* the one the hook uses:
 * `useShareActions` imports it from this mocked module, so both sides of the
 * `instanceof` that decides whether a failure's message is fit to show the user
 * are this declaration. A test throwing some other error class would prove
 * nothing about it.
 */
class SchemeShareError extends Error {}

vi.mock("@/lib/data/schemes", () => ({
  listSchemes: (...args: unknown[]) => listSchemes(...(args as [string])),
  createScheme: (...args: unknown[]) => createScheme(...args),
  updateScheme: (...args: unknown[]) => updateScheme(...args),
  fetchScheme: (...args: unknown[]) => fetchScheme(...(args as [string])),
  renameScheme: vi.fn(),
  deleteScheme: vi.fn(),
  // The visualiser imports this for the share-image studio's photo. Absent from
  // the factory it is `undefined`, and any test that reaches an upload dies on a
  // call to it rather than on whatever it was actually asserting.
  setSchemePhotoPath: vi.fn(),
  publishScheme: (...args: unknown[]) => publishScheme(...(args as [string, string])),
  unpublishScheme: vi.fn(),
  SchemeShareError,
}));

// Whether the browser's session is still valid. A write matching no rows means
// "deleted elsewhere" ONLY if this says yes — a lapsed session produces exactly
// the same empty result under RLS.
const hasLiveSession = vi.fn<() => Promise<boolean>>();
vi.mock("@/lib/supabase/session", () => ({
  hasLiveSession: () => hasLiveSession(),
}));

// Imported after the mocks are registered.
const { SchemeVisualiser } = await import("@/components/scheme-visualiser");

/* ---- helpers ----------------------------------------------------------- */

function scheme(title: string, elementName = "Armour"): Scheme {
  return {
    title,
    elements: [
      {
        id: "e1",
        name: elementName,
        paints: [
          {
            id: "p1",
            name: "Leadbelcher",
            brand: "Citadel",
            range: "Base",
            hex: "#6B6F72",
            role: "base",
          },
        ],
      },
    ],
  };
}

function row(
  id: string,
  title: string,
  data: Scheme,
  updated: string,
  version = 1,
): SchemeRow {
  return {
    id,
    user_id: "u1",
    title,
    data: toExportShape(data),
    is_public: false,
    share_slug: null,
    photo_path: null,
    version,
    created_at: updated,
    updated_at: updated,
  } as SchemeRow;
}

/** The scheme-name input doubles as a read-out of what the editor holds. */
const editorTitle = () => (screen.getByLabelText("Scheme name") as HTMLInputElement).value;

/** Seed localStorage the way the signed-out autosave would have left it. */
function seedLocal(s: Scheme) {
  localStorage.setItem(STORE, JSON.stringify({ scheme: s, blend: true }));
}

/**
 * Seed localStorage the way a signed-in session would have left it: the document
 * plus a binding saying which row it came from and what we last had in sync with
 * it. `synced` defaults to the document itself (nothing unflushed).
 */
function seedBound(
  s: Scheme,
  id: string,
  opts: { userId?: string; synced?: Scheme; version?: number } = {},
) {
  localStorage.setItem(STORE, snapshot(s, id, opts));
}

/** A stored document, as a tab writes it: the scheme and its binding together. */
function snapshot(
  s: Scheme,
  id: string,
  opts: { userId?: string; synced?: Scheme; version?: number } = {},
) {
  return JSON.stringify({
    scheme: s,
    blend: true,
    binding: {
      id,
      userId: opts.userId ?? "u1",
      syncedCanon: canonicalScheme(opts.synced ?? s),
      ...(opts.version === undefined ? {} : { version: opts.version }),
    },
  });
}

/** Another tab in this browser writing its snapshot: the key, and the event. */
function otherTabWrites(value: string) {
  localStorage.setItem(STORE, value);
  window.dispatchEvent(new StorageEvent("storage", { key: STORE, newValue: value }));
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

/** Pick a saved scheme (by row title) from the switcher beside the name. */
async function pickScheme(title: string | RegExp) {
  await act(async () => press("Switch scheme"));
  await act(async () => {
    fireEvent.click(within(screen.getByRole("list", { name: "My schemes" })).getByText(title));
  });
}

/** Open Share and use one of its items. */
async function share(item: string) {
  await act(async () => press("Share"));
  await act(async () => press(item));
}

/** "New scheme": in the switcher with an account, in "More actions" without. */
async function newScheme() {
  const menu = screen.queryByRole("button", { name: "Switch scheme" })
    ? "Switch scheme"
    : "More actions";
  await act(async () => press(menu));
  await act(async () => press("New scheme"));
}

const storedBinding = () => JSON.parse(localStorage.getItem(STORE) ?? "{}").binding ?? null;

beforeEach(() => {
  currentUser = null;
  localStorage.clear();
  listSchemes.mockReset();
  createScheme.mockReset();
  updateScheme.mockReset();
  fetchScheme.mockReset();
  // Carries both a queued rejection and its call count into the next test
  // otherwise — the publish suites assert on both.
  publishScheme.mockReset();
  createScheme.mockImplementation(async (_uid: string, data: unknown, title: string) =>
    row("new-row", title, scheme(title), "2026-01-03T00:00:00.000Z"),
  );
  // The server's side of the version check: a save lands, and moves the row on.
  updateScheme.mockImplementation(
    async (_id: string, _data: unknown, _title: string, base: number) => ({
      matched: true,
      version: base + 1,
    }),
  );
  fetchScheme.mockResolvedValue(null);
  hasLiveSession.mockReset();
  hasLiveSession.mockResolvedValue(true);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/**
 * Render with a session already in place — a cold load of a signed-in browser,
 * which is what every multi-device case actually is. Deliberately *not*
 * `renderThenSignIn`: rendering signed out first clears the binding (that's what
 * signing out does), which is the very state under test here.
 */
async function renderSignedIn(rows: SchemeRow[]) {
  listSchemes.mockResolvedValue(rows);
  currentUser = { id: "u1" };
  const view = render(<SchemeVisualiser />);
  await waitFor(() => expect(screen.getByLabelText("Scheme name")).toBeTruthy());
  await act(async () => {});
  return view;
}

/** Render signed out, let the localStorage restore effect settle, then sign in. */
async function renderThenSignIn(rows: SchemeRow[]) {
  const view = render(<SchemeVisualiser />);
  await waitFor(() => expect(screen.getByLabelText("Scheme name")).toBeTruthy());
  listSchemes.mockResolvedValue(rows);
  currentUser = { id: "u1" };
  await act(async () => {
    view.rerender(<SchemeVisualiser />);
  });
  return view;
}

/* ---- tests ------------------------------------------------------------- */

describe("SchemeVisualiser sign-in reconciliation", () => {
  it("adopts a scheme built while signed out as a new row, without overwriting the editor", async () => {
    seedLocal(scheme("Ultramarines test"));
    await renderThenSignIn([
      row("saved-1", "Older saved scheme", scheme("Older saved scheme"), "2026-01-02T00:00:00.000Z"),
    ]);

    // The local scheme was not in the saved set, so it must be created…
    await waitFor(() => expect(createScheme).toHaveBeenCalledTimes(1));
    expect(createScheme.mock.calls[0][2]).toBe("Ultramarines test");
    expect(createScheme.mock.calls[0][1]).toEqual(toExportShape(scheme("Ultramarines test")));

    // …and the editor must still show the user's work, not the saved scheme.
    expect(editorTitle()).toBe("Ultramarines test");
  });

  it("adopts local work for a brand-new user with no saved schemes", async () => {
    seedLocal(scheme("First scheme"));
    await renderThenSignIn([]);

    await waitFor(() => expect(createScheme).toHaveBeenCalledTimes(1));
    expect(createScheme.mock.calls[0][2]).toBe("First scheme");
    expect(editorTitle()).toBe("First scheme");
  });

  it("loads the most recent saved scheme when the editor is blank", async () => {
    await renderThenSignIn([
      row("saved-2", "Newest", scheme("Newest"), "2026-01-05T00:00:00.000Z"),
      row("saved-1", "Older", scheme("Older"), "2026-01-01T00:00:00.000Z"),
    ]);

    await waitFor(() => expect(editorTitle()).toBe("Newest"));
    expect(createScheme).not.toHaveBeenCalled();
  });

  it("does not re-create a scheme that is already saved", async () => {
    const built = scheme("Already saved");
    seedLocal(built);
    await renderThenSignIn([row("saved-1", "Already saved", built, "2026-01-02T00:00:00.000Z")]);

    await waitFor(() => expect(editorTitle()).toBe("Already saved"));
    expect(createScheme).not.toHaveBeenCalled();
  });
});

/**
 * The reported multi-device bugs. All three used to end the same way — a second
 * copy of the scheme in the account — because the local document had no way to
 * say which saved row it was.
 */
describe("SchemeVisualiser multi-device reconciliation", () => {
  it("does not re-create a scheme deleted on another device", async () => {
    seedBound(scheme("Deleted on the phone"), "row-1");
    await renderSignedIn([]);

    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
    expect(screen.getByRole("status").textContent).toMatch(/deleted on another device/i);
    // The bug: the local copy no longer matched anything saved, so it was
    // inserted as a new row and the delete undid itself.
    expect(createScheme).not.toHaveBeenCalled();
    expect(editorTitle()).toBe("");
    expect(storedBinding()).toBeNull();
  });

  /**
   * The banner is `fixed` and outside the poster studio, which is a `fixed
   * inset-0` modal on the same stacking layer whose Tab handler cycles within its
   * own subtree. Left rendered, it painted over the modal and put Dismiss on
   * screen with no keyboard route to it.
   */
  it("hides the notice while the share-image studio is open, and brings it back", async () => {
    // A survivor, so the editor holds a scheme with elements — "Share" is
    // disabled for an empty one.
    seedBound(scheme("Deleted on the phone"), "row-1");
    await renderSignedIn([
      row("row-2", "Still here", scheme("Still here"), "2026-01-04T00:00:00.000Z"),
    ]);
    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());

    await share("Create image");
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();

    // `notice` is state, not something the studio consumed.
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
    });
    expect(screen.getByRole("status").textContent).toMatch(/deleted on another device/i);
  });

  /**
   * A publish that matches no row has something specific to say, and the
   * visualiser used to say none of it: `useSchemeShare` dropped the message and
   * set `syncState: "error"`, a small `aria-live` span the next keystroke
   * overwrites with "Saving…". It goes to `notice` now, which stays until read.
   */
  describe("a publish that finds no row of ours", () => {
    /** Seed a saved, unpublished scheme and click "Create public link". */
    async function tryPublish() {
      const doc = scheme("Shared");
      seedBound(doc, "row-1");
      await renderSignedIn([row("row-1", "Shared", doc, "2026-01-04T00:00:00.000Z")]);
      await waitFor(() => expect(editorTitle()).toBe("Shared"));
      await share("Create public link");
    }

    it("says it may have been deleted elsewhere", async () => {
      publishScheme.mockRejectedValue(
        new SchemeShareError(
          "That scheme is no longer available — it may have been deleted on another device.",
        ),
      );
      await tryPublish();

      await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
      expect(screen.getByRole("status").textContent).toMatch(/deleted on another device/i);
    });

    it("keeps a raw failure generic", async () => {
      // Not ours: a PostgREST/network error, whose own message tells the user
      // nothing and must not be put in front of them.
      publishScheme.mockRejectedValue(new Error("TypeError: Failed to fetch"));
      await tryPublish();

      await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
      const text = screen.getByRole("status").textContent ?? "";
      expect(text).toMatch(/couldn't update sharing/i);
      expect(text).not.toMatch(/failed to fetch/i);
    });
  });

  it("opens the most recent survivor when the bound scheme was deleted", async () => {
    seedBound(scheme("Deleted on the phone"), "row-1");
    await renderSignedIn([
      row("row-2", "Still here", scheme("Still here"), "2026-01-04T00:00:00.000Z"),
    ]);

    await waitFor(() => expect(editorTitle()).toBe("Still here"));
    expect(createScheme).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toMatch(/deleted on another device/i);
    expect(storedBinding()?.id).toBe("row-2");
  });

  it("takes a rename made on another device instead of duplicating the scheme", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const doc = scheme("Old name");
    seedBound(doc, "row-1");
    await renderSignedIn([row("row-1", "Renamed on the phone", doc, "2026-01-04T00:00:00.000Z")]);

    await waitFor(() => expect(editorTitle()).toBe("Renamed on the phone"));
    expect(createScheme).not.toHaveBeenCalled();
    // …and the stale title must not be written back over the rename.
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(updateScheme).not.toHaveBeenCalled();
  });

  it("keeps local edits that never reached the server, and pushes them to the same row", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const saved = scheme("Saved copy");
    const unflushed = scheme("Edited just before the tab closed");
    // `synced` is what we last wrote; the document has moved on since.
    seedBound(unflushed, "row-1", { synced: saved });
    await renderSignedIn([row("row-1", "Saved copy", saved, "2026-01-04T00:00:00.000Z")]);

    await waitFor(() => expect(editorTitle()).toBe("Edited just before the tab closed"));
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    // Pushed to the bound row — no new row, and nothing lost.
    expect(createScheme).not.toHaveBeenCalled();
    expect(updateScheme).toHaveBeenCalledTimes(1);
    expect(updateScheme.mock.calls[0][0]).toBe("row-1");
    expect(updateScheme.mock.calls[0][2]).toBe("Edited just before the tab closed");
  });

  it("does not autosave before reconciliation has resolved", async () => {
    // The window this closes: a restored binding arms the autosave, and a save
    // that lands before the row list does pushes a stale copy over a rename.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const doc = scheme("Local copy");
    seedBound(doc, "row-1");

    let release!: (rows: SchemeRow[]) => void;
    listSchemes.mockImplementation(() => new Promise((res) => (release = res)));

    const view = render(<SchemeVisualiser />);
    await waitFor(() => expect(screen.getByLabelText("Scheme name")).toBeTruthy());
    currentUser = { id: "u1" };
    await act(async () => {
      view.rerender(<SchemeVisualiser />);
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(updateScheme).not.toHaveBeenCalled();

    await act(async () => {
      release([row("row-1", "Renamed on the phone", doc, "2026-01-04T00:00:00.000Z")]);
    });
    await waitFor(() => expect(editorTitle()).toBe("Renamed on the phone"));
  });

  it("reports a scheme deleted mid-edit instead of re-creating it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const doc = scheme("Being edited");
    seedBound(doc, "row-1");
    await renderSignedIn([row("row-1", "Being edited", doc, "2026-01-04T00:00:00.000Z")]);
    await waitFor(() => expect(editorTitle()).toBe("Being edited"));

    // Deleted elsewhere: the write matches no row, and it really is gone.
    updateScheme.mockResolvedValue({ matched: false });
    fetchScheme.mockResolvedValue(null);
    listSchemes.mockResolvedValue([]);

    const input = screen.getByLabelText("Scheme name") as HTMLInputElement;
    await act(async () => {
      input.focus();
      fireEvent.change(input, { target: { value: "Being edited!" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
    expect(createScheme).not.toHaveBeenCalled();
    expect(storedBinding()).toBeNull();
  });

  it("opens a surviving scheme when the re-list after a deletion also fails", async () => {
    // The re-list used to fall back to `[]`, which opened a blank scheme and
    // emptied the picker as if every other saved scheme had gone too.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const doc = scheme("Being edited");
    seedBound(doc, "row-1");
    await renderSignedIn([
      row("row-1", "Being edited", doc, "2026-01-04T00:00:00.000Z"),
      row("row-2", "Survivor", scheme("Survivor"), "2026-01-03T00:00:00.000Z"),
    ]);
    await waitFor(() => expect(editorTitle()).toBe("Being edited"));

    updateScheme.mockResolvedValue({ matched: false });
    fetchScheme.mockResolvedValue(null);
    listSchemes.mockRejectedValue(new Error("network"));

    const input = screen.getByLabelText("Scheme name") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "Being edited!" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    await waitFor(() => expect(editorTitle()).toBe("Survivor"));
    expect(createScheme).not.toHaveBeenCalled();
  });

  it("does not claim a deletion when the session has lapsed", async () => {
    // The ambiguity that makes `fetchScheme` alone insufficient: an anon-key
    // request has `auth.uid() = null`, so RLS matches none of our rows and a
    // live scheme reads back exactly like a deleted one. Only the session check
    // separates them — without it this blanks a scheme that is alive and well.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const doc = scheme("Alive and well");
    seedBound(doc, "row-1");
    await renderSignedIn([row("row-1", "Alive and well", doc, "2026-01-04T00:00:00.000Z")]);
    await waitFor(() => expect(editorTitle()).toBe("Alive and well"));

    updateScheme.mockResolvedValue({ matched: false });
    // Same empty answer a deletion gives — the row is invisible either way.
    fetchScheme.mockResolvedValue(null);
    hasLiveSession.mockResolvedValue(false);

    const input = screen.getByLabelText("Scheme name") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "Alive and well!" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.queryByRole("status")).toBeNull();
    expect(storedBinding()?.id).toBe("row-1");
    expect(editorTitle()).toBe("Alive and well!");
    expect(createScheme).not.toHaveBeenCalled();
  });

  it("does not clobber a scheme selected while a save was in flight", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const doc = scheme("First");
    seedBound(doc, "row-1");
    await renderSignedIn([
      row("row-1", "First", doc, "2026-01-04T00:00:00.000Z"),
      row("row-2", "Second", scheme("Second"), "2026-01-03T00:00:00.000Z"),
    ]);
    await waitFor(() => expect(editorTitle()).toBe("First"));

    // A write that will come back "deleted", released only after the user has
    // moved on to another scheme.
    let finish!: (v: { matched: boolean }) => void;
    updateScheme.mockImplementation(() => new Promise((res) => (finish = res)));
    fetchScheme.mockResolvedValue(null);
    // Deliberately headed by a row the user did NOT pick: an ungated completion
    // would open this one, so the assertion can tell the two apart.
    listSchemes.mockResolvedValue([
      row("row-3", "Third", scheme("Third"), "2026-01-05T00:00:00.000Z"),
      row("row-2", "Second", scheme("Second"), "2026-01-03T00:00:00.000Z"),
    ]);

    const input = screen.getByLabelText("Scheme name") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "First edited" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    // Switch schemes while that write is still out.
    await pickScheme("Second");
    await waitFor(() => expect(editorTitle()).toBe("Second"));

    await act(async () => {
      finish({ matched: false });
    });

    // The stale completion must not swap the editor out from under them.
    expect(editorTitle()).toBe("Second");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("discards refetched rows that a save has already overtaken", async () => {
    // Fake timers, like every sibling that waits on the autosave. The debounce
    // is exactly 1000ms and `waitFor`'s default budget is also 1000ms, so
    // waiting for the save in real time is a dead heat — it passes only while
    // the machine is idle enough for the final poll to land after the timer.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const doc = scheme("Before");
    seedBound(doc, "row-1");
    await renderSignedIn([row("row-1", "Before", doc, "2026-01-04T00:00:00.000Z")]);
    await waitFor(() => expect(editorTitle()).toBe("Before"));

    // The refetch is in flight when a save lands. Its rows predate that write,
    // and the write moved `syncedCanon` on, so applying them would look "clean"
    // and quietly replace the visible edits with the pre-save copy.
    let releaseRows!: (rows: SchemeRow[]) => void;
    listSchemes.mockImplementation(() => new Promise((res) => (releaseRows = res)));
    vi.setSystemTime(Date.now() + 60_000);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    const input = screen.getByLabelText("Scheme name") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "Edited after the refetch started" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(updateScheme).toHaveBeenCalled();

    await act(async () => {
      releaseRows([row("row-1", "Before", doc, "2026-01-04T00:00:00.000Z")]);
    });

    expect(editorTitle()).toBe("Edited after the refetch started");
  });

  it("does not let a stale refetch revert a publish, and cost the shared link", async () => {
    // `patchRow` is how every non-autosave column write reports itself, and it
    // has to move `saveSeqRef` — otherwise a refetch already in flight returns
    // pre-publish rows and reverts `share_slug` to null in the cache. The damage
    // isn't the stale cache: it re-enables the publish control, and
    // `useShareActions` reads `row.share_slug ?? makeShareSlug(…)`, so the next
    // click mints a NEW slug over the old one and kills a link already sent.
    const doc = scheme("Shared");
    const stale = row("row-1", "Shared", doc, "2026-01-04T00:00:00.000Z");
    seedBound(doc, "row-1");
    await renderSignedIn([stale]);
    await waitFor(() => expect(editorTitle()).toBe("Shared"));

    let releaseRows!: (rows: SchemeRow[]) => void;
    listSchemes.mockImplementation(() => new Promise((res) => (releaseRows = res)));
    vi.setSystemTime(Date.now() + 60_000);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    publishScheme.mockResolvedValue("shared-a1b2c3d4e5");
    await share("Create public link");
    await waitFor(() => expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy());

    // The refetch comes back holding the row as it was before the publish.
    await act(async () => {
      releaseRows([stale]);
    });

    // Still published, so the link the user just copied is still the live one,
    // and there is no publish control on screen — which is what stops a second
    // click minting a second slug over the top of it.
    expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create public link" })).toBeNull();
    expect(publishScheme).toHaveBeenCalledTimes(1);
  });

  it("asks only for the signed-in user's own rows", async () => {
    // RLS ORs "select own" with "select public", so an unfiltered query also
    // returns strangers' published schemes — which would then be reconciled
    // against, and could be the row opened after a deletion.
    seedBound(scheme("Mine"), "row-1");
    await renderSignedIn([row("row-1", "Mine", scheme("Mine"), "2026-01-04T00:00:00.000Z")]);
    await waitFor(() => expect(listSchemes).toHaveBeenCalledWith("u1"));
  });

  it("keeps saving when a write matches no row but the scheme still exists", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const doc = scheme("Still there");
    seedBound(doc, "row-1");
    await renderSignedIn([row("row-1", "Still there", doc, "2026-01-04T00:00:00.000Z")]);
    await waitFor(() => expect(editorTitle()).toBe("Still there"));

    // Refused every time, yet the row is there, unchanged. Something odd is
    // going on server-side; the editor must not give up the user's text or
    // claim a deletion over it.
    updateScheme.mockResolvedValue({ matched: false });
    fetchScheme.mockResolvedValue(row("row-1", "Still there", doc, "2026-01-04T00:00:00.000Z"));

    const input = screen.getByLabelText("Scheme name") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "Still there!" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.queryByRole("status")).toBeNull();
    expect(storedBinding()?.id).toBe("row-1");
    expect(editorTitle()).toBe("Still there!");
  });

  it("ignores a binding left by a different account on the same browser", async () => {
    const doc = scheme("u1's scheme");
    seedBound(doc, "row-1", { userId: "u1" });
    currentUser = null;
    localStorage.setItem(
      STORE,
      JSON.stringify({
        scheme: doc,
        blend: true,
        binding: { id: "row-1", userId: "u1", syncedCanon: canonicalScheme(doc) },
      }),
    );

    // A cold load as u2, with u1's binding still in this browser's storage.
    listSchemes.mockResolvedValue([
      row("row-9", "u2's own", scheme("u2's own"), "2026-01-04T00:00:00.000Z"),
    ]);
    currentUser = { id: "u2" };
    render(<SchemeVisualiser />);
    await waitFor(() => expect(screen.getByLabelText("Scheme name")).toBeTruthy());
    await act(async () => {});

    // u2's rows say nothing about u1's binding: no "deleted" claim, and the
    // content path adopts the visible work as u2's own new scheme.
    await waitFor(() => expect(createScheme).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("picks up another device's changes when the tab regains focus", async () => {
    const doc = scheme("Before");
    seedBound(doc, "row-1");
    await renderSignedIn([row("row-1", "Before", doc, "2026-01-04T00:00:00.000Z")]);
    await waitFor(() => expect(editorTitle()).toBe("Before"));

    listSchemes.mockClear();
    // A rename bumps the row's version, server-side, like any content change.
    listSchemes.mockResolvedValue([
      row("row-1", "Renamed on the phone", doc, "2026-01-05T00:00:00.000Z", 2),
    ]);
    // The refetch is throttled; the initial load counts as the last one.
    vi.setSystemTime(Date.now() + 60_000);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => expect(editorTitle()).toBe("Renamed on the phone"));

    // Throttled: a second focus straight after doesn't re-query.
    listSchemes.mockClear();
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(listSchemes).not.toHaveBeenCalled();
  });

  it("leaves the editor alone on refocus when it holds unsaved edits", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const doc = scheme("Before");
    seedBound(doc, "row-1");
    await renderSignedIn([row("row-1", "Before", doc, "2026-01-04T00:00:00.000Z")]);
    await waitFor(() => expect(editorTitle()).toBe("Before"));

    const input = screen.getByLabelText("Scheme name") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "Mid-sentence" } });
    });

    // A rename bumps the row's version, server-side, like any content change.
    listSchemes.mockResolvedValue([
      row("row-1", "Renamed on the phone", doc, "2026-01-05T00:00:00.000Z", 2),
    ]);
    vi.advanceTimersByTime(60_000);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    // Typing must not be yanked out from under the user by a background refresh.
    expect(editorTitle()).toBe("Mid-sentence");
  });
});

describe("SchemeVisualiser autosave suppression", () => {
  it("does not write back a scheme it has just loaded", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await renderThenSignIn([
      row("saved-1", "Loaded scheme", scheme("Loaded scheme"), "2026-01-02T00:00:00.000Z"),
    ]);
    await waitFor(() => expect(editorTitle()).toBe("Loaded scheme"));

    // Past the 1s autosave debounce with no user edit in between.
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(updateScheme).not.toHaveBeenCalled();
  });

  it("does not write back a scheme it has just adopted", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    seedLocal(scheme("Adopted"));
    await renderThenSignIn([
      row("saved-1", "Something else", scheme("Something else"), "2026-01-02T00:00:00.000Z"),
    ]);
    await waitFor(() => expect(createScheme).toHaveBeenCalledTimes(1));

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(updateScheme).not.toHaveBeenCalled();
  });
});

/**
 * Replacing the editor's whole document while a saved row is active.
 *
 * `?preset=` and `?new=1` have always gone through `adoptScheme` for this
 * reason, and both hooks document why. Import and Reset did not: they called
 * `setScheme` directly, so the debounced autosave wrote the replacement over
 * whatever row was active — a file import silently destroyed a saved scheme,
 * with no confirmation anywhere in the path.
 */
describe("SchemeVisualiser whole-document replacement", () => {
  const activeRow = () =>
    row("row-1", "Saved work", scheme("Saved work"), "2026-01-04T00:00:00.000Z");

  it("imports as a new row rather than over the active saved scheme", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    seedBound(scheme("Saved work"), "row-1");
    await renderSignedIn([activeRow()]);
    await waitFor(() => expect(editorTitle()).toBe("Saved work"));

    const incoming = scheme("From a file", "Cloak");
    await act(async () => {
      fireEvent.change(document.querySelector('input[type="file"]')!, {
        target: {
          files: [
            new File([JSON.stringify(toExportShape(incoming))], "s.json", {
              type: "application/json",
            }),
          ],
        },
      });
    });

    await waitFor(() => expect(createScheme).toHaveBeenCalledTimes(1));
    expect(createScheme.mock.calls[0][2]).toBe("From a file");
    // The saved row must be untouched — that's the whole point.
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(updateScheme).not.toHaveBeenCalledWith(
      "row-1",
      expect.anything(),
      expect.stringContaining("From a file"),
    );
  });

  it("resets to a new row rather than blanking the active saved scheme", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    seedBound(scheme("Saved work"), "row-1");
    await renderSignedIn([activeRow()]);
    await waitFor(() => expect(editorTitle()).toBe("Saved work"));

    await newScheme();

    await waitFor(() => expect(createScheme).toHaveBeenCalledTimes(1));
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    // Nothing may have written a blank document to the row that was active.
    for (const call of updateScheme.mock.calls) expect(call[0]).not.toBe("row-1");
  });

  it("does not prompt a signed-in user, whose old scheme stays saved", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    seedBound(scheme("Saved work"), "row-1");
    await renderSignedIn([activeRow()]);
    await waitFor(() => expect(editorTitle()).toBe("Saved work"));

    await newScheme();

    expect(confirmSpy).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it("prompts a signed-out user, for whom localStorage is the only copy", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    seedLocal(scheme("Only copy"));
    render(<SchemeVisualiser />);
    await waitFor(() => expect(editorTitle()).toBe("Only copy"));

    await newScheme();

    expect(confirmSpy).toHaveBeenCalled();
    // Declined, so nothing was destroyed.
    expect(editorTitle()).toBe("Only copy");
    confirmSpy.mockRestore();
  });
});

/**
 * A stored document whose scheme won't parse. The restore falls back to a blank
 * seed, and the binding has to go with it: `patchLocalDoc` *preserves* the
 * binding, so leaving it behind presented that blank seed as the bound row's
 * latest content, and the next reconciliation flushed it over the real one.
 */
describe("SchemeVisualiser corrupt local document", () => {
  // Note: there is deliberately no signed-out "binding is cleared" case here —
  // signing out clears the binding anyway, so such a test passes with or without
  // the fix. `local-store.test.ts` covers `clearStoredScheme` directly instead.
  it("does not flush the blank seed over the bound row on the next sign-in", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const real = scheme("The real saved scheme");
    localStorage.setItem(
      STORE,
      JSON.stringify({
        scheme: { title: "Corrupt", elements: 42 },
        blend: true,
        binding: { id: "row-1", userId: "u1", syncedCanon: canonicalScheme(real) },
      }),
    );

    await renderSignedIn([row("row-1", "The real saved scheme", real, "2026-01-04T00:00:00.000Z")]);

    // With the binding gone, the saved row is simply loaded — never overwritten.
    await waitFor(() => expect(editorTitle()).toBe("The real saved scheme"));
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    for (const call of updateScheme.mock.calls) {
      expect(call[1]).not.toEqual(toExportShape({ title: "", elements: [] }));
    }
  });
});

/**
 * A save that completes after the user has moved to another scheme used to
 * re-point the binding at the row it wrote, while the document held the row
 * they'd switched to. `planReload` then read that as "unflushed edits to the old
 * row" and pushed the new row's content over the old one.
 */
describe("SchemeVisualiser binding after a stale save", () => {
  it("does not re-point the binding at a scheme the editor has left", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    seedBound(scheme("First"), "row-1");
    await renderSignedIn([
      row("row-1", "First", scheme("First"), "2026-01-04T00:00:00.000Z"),
      row("row-2", "Second", scheme("Second"), "2026-01-03T00:00:00.000Z"),
    ]);
    await waitFor(() => expect(editorTitle()).toBe("First"));

    // A successful write to row-1, held open until after the switch.
    let finish!: (v: { matched: boolean }) => void;
    updateScheme.mockImplementation(() => new Promise((res) => (finish = res)));

    await act(async () => {
      fireEvent.change(screen.getByLabelText("Scheme name"), {
        target: { value: "First edited" },
      });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    await pickScheme("Second");
    await waitFor(() => expect(editorTitle()).toBe("Second"));

    await act(async () => {
      finish({ matched: true });
    });

    // The document is row-2's; the binding must say so, not row-1.
    expect(storedBinding()?.id).toBe("row-2");
  });
});

/**
 * The per-account scheme cap.
 *
 * Detected by matching the `enforce_scheme_quota` trigger's message, so this
 * suite is also the drift guard on that string: change the wording in
 * `supabase/schema.sql` without changing `isSchemeLimitError` and the user gets
 * a generic "Sync error" instead of something actionable.
 */
describe("SchemeVisualiser scheme limit", () => {
  const limitError = Object.assign(
    new Error("Scheme limit reached (max 100 per account)."),
    { code: "23514" },
  );

  it("reports the cap where it will still be there a second later", async () => {
    // Deliberately `notice` (the banner) rather than `syncState` (the small
    // aria-live span): that span is overwritten by "Saving…" one second after
    // the next keystroke, so the message the user most needs was the one most
    // likely to be missed.
    seedLocal(scheme("Doesn't matter"));
    createScheme.mockRejectedValue(limitError);
    await renderSignedIn([
      row("row-1", "Existing", scheme("Existing"), "2026-01-04T00:00:00.000Z"),
    ]);

    await newScheme();

    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
    expect(screen.getByRole("status").textContent).toMatch(/maximum number of saved schemes/i);
  });

  it("does not create two rows when New is double-clicked", async () => {
    let release!: (row: SchemeRow) => void;
    createScheme.mockImplementation(() => new Promise((res) => (release = res)));
    await renderSignedIn([
      row("row-1", "Existing", scheme("Existing"), "2026-01-04T00:00:00.000Z"),
    ]);

    await act(async () => press("Switch scheme"));
    const button = screen.getByRole("button", { name: "New scheme" });
    await act(async () => {
      fireEvent.click(button);
      fireEvent.click(button);
    });

    expect(createScheme).toHaveBeenCalledTimes(1);
    await act(async () => {
      release(row("new-row", "Untitled scheme", emptyScheme(), "2026-01-06T00:00:00.000Z"));
    });
  });
});

describe("SchemeVisualiser sign-out", () => {
  it("keeps the editor and localStorage intact when the user signs out", async () => {
    seedLocal(scheme("Still mine"));
    const view = await renderThenSignIn([]);
    await waitFor(() => expect(createScheme).toHaveBeenCalledTimes(1));

    currentUser = null;
    await act(async () => {
      view.rerender(<SchemeVisualiser />);
    });

    expect(editorTitle()).toBe("Still mine");
    const stored = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    expect(stored.scheme.title).toBe("Still mine");
    // The binding goes — it belongs to a session that has ended — but the
    // document stays, so signed-out editing carries on as it always did.
    expect(stored.binding ?? null).toBeNull();
  });
});

/**
 * The tab and device cases, end to end. Every overwrite bug this feature has had
 * was one of these: a writer that hadn't seen the latest copy of a scheme, and
 * nothing between it and the row to say so. The design now has three layers,
 * and each test below is aimed at one:
 *
 * - a tab's binding is its own (the v0.17.1 bug: a second tab re-pointed this
 *   one at its scheme, and the autosave wrote over it);
 * - every save names its base version, and a refused one is merged rather than
 *   forced (renames, a second device, a reopened tab with unflushed edits);
 * - only a genuine same-part clash asks the user, and every answer keeps both
 *   copies reachable until the user says otherwise.
 */
describe("SchemeVisualiser across tabs and devices", () => {
  const raptors = scheme("Raptors", "Green armour");
  const deathGuard = scheme("Death Guard 30k", "Power armour");
  const exported = (call: unknown[]) => call[1] as { elements: { name: string }[] };

  it("never writes another tab's scheme over this one's row (the v0.17.1 overwrite)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    seedBound(raptors, "row-raptors", { version: 1 });
    await renderSignedIn([
      row("row-raptors", "Raptors", raptors, "2026-01-05T00:00:00.000Z"),
      row("row-dg", "Death Guard 30k", deathGuard, "2026-01-04T00:00:00.000Z"),
    ]);
    await waitFor(() => expect(editorTitle()).toBe("Raptors"));

    // Another tab opens Death Guard: its snapshot, binding and all, lands in the
    // shared key, and this tab hears about it.
    await act(async () => {
      otherTabWrites(snapshot(deathGuard, "row-dg", { version: 1 }));
    });
    // …and later this tab comes back to the foreground and is edited.
    vi.setSystemTime(Date.now() + 60_000);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Scheme name"), { target: { value: "Raptors II" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(updateScheme.mock.calls.map((c) => c[0])).toEqual(["row-raptors"]);
    expect(editorTitle()).toBe("Raptors II");
    // And what this tab persists is its own scheme *with its own binding* — so
    // a reload can't pair Raptors with Death Guard's row either.
    const stored = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    expect(stored.scheme.title).toBe("Raptors II");
    expect(stored.binding.id).toBe("row-raptors");
  });

  it("merges a rename made elsewhere into this tab's unsaved edits", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const base = scheme("Death Guard", "Armour");
    // Edits this tab hasn't saved yet, based on version 1…
    seedBound(scheme("Death Guard", "Weathered armour"), "row-1", { synced: base, version: 1 });
    await renderSignedIn([row("row-1", "Death Guard", base, "2026-01-04T00:00:00.000Z", 1)]);
    // …while /my-schemes renamed the row, moving it to version 2.
    updateScheme.mockResolvedValueOnce({ matched: false });
    fetchScheme.mockResolvedValue(row("row-1", "Death Guard 30k", base, "2026-01-05T00:00:00.000Z", 2));

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    await waitFor(() => expect(editorTitle()).toBe("Death Guard 30k"));
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    // Refused once, then saved on top of version 2: the new name *and* the edits.
    expect(updateScheme).toHaveBeenCalledTimes(2);
    const [id, data, title, baseVersion] = updateScheme.mock.calls[1];
    expect([id, title, baseVersion]).toEqual(["row-1", "Death Guard 30k", 2]);
    expect(exported([id, data]).elements[0].name).toBe("Weathered armour");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("takes another tab's newer copy at once when this one has nothing unsaved", async () => {
    seedBound(deathGuard, "row-1", { version: 1 });
    await renderSignedIn([row("row-1", "Death Guard 30k", deathGuard, "2026-01-04T00:00:00.000Z", 1)]);
    await waitFor(() => expect(editorTitle()).toBe("Death Guard 30k"));

    listSchemes.mockResolvedValue([
      row("row-1", "Death Guard (Heresy)", deathGuard, "2026-01-05T00:00:00.000Z", 2),
    ]);
    // No focus change and no wait for the throttle: two windows side by side
    // never fire `visibilitychange`, so the other tab's save is the signal.
    await act(async () => {
      otherTabWrites(snapshot(scheme("Death Guard (Heresy)", "Power armour"), "row-1", { version: 2 }));
    });

    await waitFor(() => expect(editorTitle()).toBe("Death Guard (Heresy)"));
    expect(updateScheme).not.toHaveBeenCalled();
  });

  describe("when both sides changed the same part", () => {
    const base = scheme("Death Guard", "Armour");
    const mine = scheme("Death Guard", "Green armour");
    const theirs = row("row-1", "Death Guard", scheme("Death Guard", "Rusted armour"), "2026-01-05T00:00:00.000Z", 2);

    /** Unsaved edits here; a different edit saved elsewhere since. */
    async function renderConflicted() {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      seedBound(mine, "row-1", { synced: base, version: 1 });
      await renderSignedIn([
        theirs,
        row("row-2", "Raptors", raptors, "2026-01-03T00:00:00.000Z"),
      ]);
      await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    }

    it("writes nothing, keeps the edits, and asks", async () => {
      // The reopened-tab case that used to push these edits straight over the
      // other device's save.
      await renderConflicted();
      expect(screen.getByRole("alert").textContent).toMatch(/also changed in another tab/i);

      await act(async () => {
        fireEvent.change(screen.getByLabelText("Scheme name"), { target: { value: "Still typing" } });
      });
      await act(async () => {
        vi.advanceTimersByTime(5000);
      });
      expect(updateScheme).not.toHaveBeenCalled();
      expect(editorTitle()).toBe("Still typing");
      // Persisted, so a reload finds the same question rather than losing the work.
      expect(JSON.parse(localStorage.getItem(STORE) ?? "{}").scheme.title).toBe("Still typing");
    });

    it("keep mine: saves this version on top of the other one", async () => {
      await renderConflicted();
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Keep mine" }));
      });
      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(updateScheme).toHaveBeenCalledTimes(1);
      const call = updateScheme.mock.calls[0];
      expect(call[0]).toBe("row-1");
      expect(call[3]).toBe(2); // based on the version it chose to replace
      expect(exported(call).elements[0].name).toBe("Green armour");
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("use the other: opens the other version and writes nothing", async () => {
      await renderConflicted();
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Use the other" }));
      });
      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(updateScheme).not.toHaveBeenCalled();
      expect(JSON.parse(localStorage.getItem(STORE) ?? "{}").scheme.elements[0].name).toBe(
        "Rusted armour",
      );
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("keep both: saves this version as a new scheme and leaves the other alone", async () => {
      await renderConflicted();
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Keep both" }));
      });
      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(createScheme).toHaveBeenCalledTimes(1);
      const [, data, title] = createScheme.mock.calls[0];
      expect(title).toBe("Death Guard (copy)");
      expect((data as { elements: { name: string }[] }).elements[0].name).toBe("Green armour");
      expect(updateScheme.mock.calls.filter((c) => c[0] === "row-1")).toEqual([]);
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("asks before switching away, and stays put if told no", async () => {
      await renderConflicted();
      const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
      await pickScheme("Raptors");
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(editorTitle()).toBe("Death Guard");
      expect(screen.getByRole("alert")).toBeTruthy();

      confirm.mockReturnValue(true);
      await pickScheme("Raptors");
      await waitFor(() => expect(editorTitle()).toBe("Raptors"));
      expect(screen.queryByRole("alert")).toBeNull();
      expect(updateScheme).not.toHaveBeenCalled();
      confirm.mockRestore();
    });
  });

  it("still opens its scheme on first load if the server's version went backwards", async () => {
    // Can't happen in normal use — versions only rise — but a project rebuilt
    // from a backup would do it, and sitting the load out left an unbound
    // editor and an empty picker.
    seedBound(deathGuard, "row-1", { version: 9 });
    await renderSignedIn([row("row-1", "Death Guard 30k", deathGuard, "2026-01-04T00:00:00.000Z", 3)]);
    await waitFor(() => expect(storedBinding()?.version).toBe(3));
    expect(editorTitle()).toBe("Death Guard 30k");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("sends one save at a time, each based on the last one's version", async () => {
    // Two saves out at once would both name version 1, and the second would be
    // refused by the first — a conflict with yourself.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    seedBound(deathGuard, "row-1", { version: 1 });
    await renderSignedIn([row("row-1", "Death Guard 30k", deathGuard, "2026-01-04T00:00:00.000Z", 1)]);
    await waitFor(() => expect(editorTitle()).toBe("Death Guard 30k"));

    let land!: (v: { matched: true; version: number }) => void;
    updateScheme.mockImplementationOnce(() => new Promise((res) => (land = res)));
    const input = screen.getByLabelText("Scheme name");
    await act(async () => {
      fireEvent.change(input, { target: { value: "First" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    await act(async () => {
      fireEvent.change(input, { target: { value: "Second" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(updateScheme).toHaveBeenCalledTimes(1);

    await act(async () => {
      land({ matched: true, version: 2 });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(updateScheme).toHaveBeenCalledTimes(2);
    expect(updateScheme.mock.calls[1][2]).toBe("Second");
    expect(updateScheme.mock.calls[1][3]).toBe(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("reopens a scheme from the picker as last saved, not as first loaded", async () => {
    // The picker's cached rows used to keep `data` from the initial list, so
    // switching away and back opened the pre-save copy — and the next keystroke
    // saved it over the newer one.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    seedBound(deathGuard, "row-1", { version: 1 });
    await renderSignedIn([
      row("row-1", "Death Guard 30k", deathGuard, "2026-01-04T00:00:00.000Z", 1),
      row("row-2", "Raptors", raptors, "2026-01-03T00:00:00.000Z", 1),
    ]);
    await waitFor(() => expect(editorTitle()).toBe("Death Guard 30k"));
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Scheme name"), { target: { value: "Death Guard (saved)" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(updateScheme).toHaveBeenCalledTimes(1);

    await pickScheme("Raptors");
    await waitFor(() => expect(editorTitle()).toBe("Raptors"));
    await pickScheme("Death Guard (saved)");
    await waitFor(() => expect(editorTitle()).toBe("Death Guard (saved)"));

    // And it is reopened *as* version 2, so the next save is based on it rather
    // than being refused for naming the copy it replaced.
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Scheme name"), { target: { value: "Again" } });
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(updateScheme.mock.calls.at(-1)?.slice(2)).toEqual(["Again", 2]);
  });

  describe("saves that are still out", () => {
    type Landed = { matched: true; version: number };
    // Row 1 is renamed as these go, so it's found as the one that isn't row 2.
    const pick = (id: "row-1" | "row-2") =>
      pickScheme(id === "row-2" ? "Raptors" : /^(Death Guard 30k|Edited)$/);
    const rename = (value: string) =>
      act(async () => {
        fireEvent.change(screen.getByLabelText("Scheme name"), { target: { value } });
      });
    const wait = (ms = 2000) =>
      act(async () => {
        vi.advanceTimersByTime(ms);
      });

    async function renderTwo() {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      seedBound(deathGuard, "row-1", { version: 1 });
      await renderSignedIn([
        row("row-1", "Death Guard 30k", deathGuard, "2026-01-04T00:00:00.000Z", 1),
        row("row-2", "Raptors", raptors, "2026-01-03T00:00:00.000Z", 1),
      ]);
      await waitFor(() => expect(editorTitle()).toBe("Death Guard 30k"));
    }

    it("keeps an edit when its scheme is left and reopened before the save lands", async () => {
      await renderTwo();
      let land!: (v: Landed) => void;
      updateScheme.mockImplementationOnce(() => new Promise((res) => (land = res)));
      await rename("Edited");
      await wait();
      await pick("row-2");
      await pick("row-1");
      expect(editorTitle()).toBe("Edited");
      await act(async () => land({ matched: true, version: 2 }));
      await wait();
      expect(editorTitle()).toBe("Edited");
      // Nothing may put the pre-edit copy back.
      expect(updateScheme.mock.calls.every((c) => c[2] === "Edited")).toBe(true);
      expect(storedBinding().syncedCanon).toContain("Edited");
    });

    it("still saves an edit that was queued behind another when the scheme is left", async () => {
      await renderTwo();
      let land!: (v: Landed) => void;
      updateScheme.mockImplementationOnce(() => new Promise((res) => (land = res)));
      await rename("First");
      await wait();
      await rename("Second");
      await wait();
      await pick("row-2");
      await act(async () => land({ matched: true, version: 2 }));
      await wait();
      const saves = updateScheme.mock.calls.filter((c) => c[0] === "row-1");
      expect(saves.map((c) => [c[2], c[3]])).toEqual([
        ["First", 1],
        ["Second", 2],
      ]);
      expect(editorTitle()).toBe("Raptors");
    });

    it("says so, and brings the edit back on reopening, when it can't be saved after leaving", async () => {
      await renderTwo();
      updateScheme.mockRejectedValue(new Error("offline"));
      await rename("Edited");
      await pick("row-2");
      await wait();
      expect(screen.getByRole("status").textContent).toMatch(/Edited.*haven't been saved/);
      await pick("row-1");
      expect(editorTitle()).toBe("Edited");
    });

    it("recognises its own save when the response was lost", async () => {
      await renderTwo();
      updateScheme.mockRejectedValueOnce(new Error("dropped"));
      await rename("First");
      await wait();
      // It had landed all the same.
      fetchScheme.mockResolvedValue(
        row("row-1", "First", { ...deathGuard, title: "First" }, "2026-01-05T00:00:00.000Z", 2),
      );
      await rename("Second");
      await wait();
      await wait();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(updateScheme.mock.calls.at(-1)?.slice(2)).toEqual(["Second", 2]);
    });
  });

  describe("answering a conflict when something is in the way", () => {
    const base = scheme("Death Guard", "Armour");
    const click = (name: string) =>
      act(async () => {
        fireEvent.click(screen.getByRole("button", { name }));
      });
    async function conflicted(title = "Death Guard", data?: unknown) {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      seedBound(scheme(title, "Green armour"), "row-1", {
        synced: { ...base, title },
        version: 1,
      });
      const theirs = row("row-1", title, scheme(title, "Rusted armour"), "2026-01-05T00:00:00.000Z", 2);
      await renderSignedIn([data ? { ...theirs, data: data as SchemeRow["data"] } : theirs]);
      await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    }

    it("keep both: keeps what is typed while the copy is being created", async () => {
      await conflicted();
      let created!: (r: SchemeRow) => void;
      createScheme.mockImplementationOnce(() => new Promise((res) => (created = res)));
      await click("Keep both");
      await act(async () => {
        fireEvent.change(screen.getByLabelText("Scheme name"), { target: { value: "Typed since" } });
      });
      await act(async () => created(row("new-row", "x", base, "2026-01-06T00:00:00.000Z", 1)));
      expect(editorTitle()).toBe("Typed since");
      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(updateScheme.mock.calls.map((c) => [c[0], c[2]])).toEqual([["new-row", "Typed since"]]);
    });

    it("keep both: says why when the account is at its scheme limit", async () => {
      await conflicted();
      createScheme.mockRejectedValueOnce({ message: "Scheme limit reached (max 100 per account)." });
      await click("Keep both");
      expect(screen.getByRole("alert").textContent).toMatch(/maximum number of saved schemes/i);
      expect(screen.getByRole("button", { name: "Keep both" })).toBeTruthy();
    });

    it("keep both: fits the copy's title within the limit", async () => {
      await conflicted("x".repeat(200));
      await click("Keep both");
      const title = createScheme.mock.calls[0][2] as string;
      expect(title).toHaveLength(200);
      expect(title.endsWith(" (copy)")).toBe(true);
    });

    it("can still be answered when the other version is unreadable", async () => {
      await conflicted("Death Guard", { elements: "nope" });
      await click("Use the other");
      expect(screen.getByRole("alert").textContent).toMatch(/can't be read/i);
      await click("Keep mine");
      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(updateScheme.mock.calls[0]?.[3]).toBe(2);
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });
});

/** An empty scheme: name a first element, or open an example. */
describe("SchemeVisualiser starter", () => {
  const example = () => screen.findByRole("button", { name: "Ultramarines" });

  it("adds the first element by name and goes straight to its paints", async () => {
    render(<SchemeVisualiser />);
    fireEvent.change(await screen.findByLabelText("First element"), { target: { value: "Robes" } });
    press("Add");
    expect(screen.getByLabelText("Element name")).toHaveProperty("value", "Robes");
    expect(document.activeElement).toBe(
      screen.getByRole("combobox", { name: "Search paints to add" }),
    );
    expect(screen.queryByLabelText("First element")).toBeNull();
  });

  it("opens an example without asking when there is nothing to lose", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<SchemeVisualiser />);
    fireEvent.click(await example());
    expect(editorTitle()).toBe("Ultramarines");
    expect(confirmSpy).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it("asks a signed-out user before an example replaces a scheme they named", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    seedLocal({ title: "Just a name so far", elements: [] });
    render(<SchemeVisualiser />);
    fireEvent.click(await example());
    expect(confirmSpy).toHaveBeenCalled();
    expect(editorTitle()).toBe("Just a name so far");
    confirmSpy.mockRestore();
  });

  it("saves an example as a new row when the saved scheme it's opened from has a name", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const named = { title: "Mine", elements: [] };
    seedBound(named, "row-1");
    await renderSignedIn([row("row-1", "Mine", named, "2026-01-04T00:00:00.000Z")]);
    await act(async () => {
      fireEvent.click(await example());
    });
    await waitFor(() => expect(createScheme).toHaveBeenCalledTimes(1));
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    for (const call of updateScheme.mock.calls) expect(call[0]).not.toBe("row-1");
  });
});

describe("SchemeVisualiser element order", () => {
  it("reorders elements from their handles", async () => {
    const one = scheme("Two parts", "Armour").elements[0];
    seedLocal({ title: "Two parts", elements: [one, { ...one, id: "e2", name: "Robes" }] });
    render(<SchemeVisualiser />);
    fireEvent.keyDown(await screen.findByRole("button", { name: "Reorder Robes, 2 of 2" }), {
      key: "ArrowUp",
    });
    const names = screen.getAllByLabelText("Element name").map((e) => (e as HTMLInputElement).value);
    expect(names).toEqual(["Robes", "Armour"]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Reorder Robes, 1 of 2" }));
  });
});
