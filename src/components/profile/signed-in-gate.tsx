"use client";

/**
 * Shared auth gate for the profile pages (`/my-schemes`, `/my-paints`). Shows a
 * sign-in card when signed out and its children once signed in, so the two
 * pages gate identically.
 *
 * It draws the page's heading in every state but the last: signed in, the
 * heading shares its row with that page's own controls, so the page draws it.
 */
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { GoogleButton } from "@/components/auth/google-button";

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-2xl font-bold tracking-tight">{children}</h1>;
}

/** A card for a page with nothing to list: one line, and what to do about it. */
export function EmptyCard({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card px-5 py-10 text-center shadow-sm">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function SignedInGate({
  title,
  prompt,
  signedOut,
  children,
}: {
  title: string;
  /** What signing in gets you here: "Sign in to save your schemes". */
  prompt: string;
  /** Anything worth offering below the card without an account. */
  signedOut?: ReactNode;
  children: ReactNode;
}) {
  const { configured, user, loading } = useAuth();
  if (configured && !loading && user) return <>{children}</>;

  return (
    <>
      <div className="mb-4">
        <PageTitle>{title}</PageTitle>
      </div>
      {configured && loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <>
          <EmptyCard title={configured ? prompt : "Accounts aren\u2019t switched on here"}>
            {configured ? <GoogleButton /> : null}
          </EmptyCard>
          {signedOut}
        </>
      )}
    </>
  );
}
