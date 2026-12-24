"use client";

/**
 * The header's page links. One row, with the signed-in pages simply following
 * the public ones, and the page you're on marked.
 *
 * On a phone these collapse into `mobile-nav`, which renders the same lists.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./auth/auth-provider";

export const SITE_LINKS = [
  { href: "/paints", label: "Paints" },
  { href: "/visualiser", label: "Visualiser" },
];

export const PROFILE_LINKS = [
  { href: "/my-schemes", label: "My schemes" },
  { href: "/my-paints", label: "My paints" },
];

/** The links to show, and whether each is the page (or section) you're on. */
export function useNavLinks() {
  const { user } = useAuth();
  const pathname = usePathname() ?? "";
  return [...SITE_LINKS, ...(user ? PROFILE_LINKS : [])].map((l) => ({
    ...l,
    current: pathname === l.href || pathname.startsWith(`${l.href}/`),
  }));
}

export function SiteNav() {
  const links = useNavLinks();
  return (
    <nav aria-label="Site" className="ml-2 hidden items-center gap-1 text-sm sm:flex">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.current ? "page" : undefined}
          className={`rounded-md px-2.5 py-1.5 transition-colors hover:bg-muted hover:text-foreground lg:px-3 ${
            l.current ? "font-medium text-foreground" : "text-muted-foreground"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
