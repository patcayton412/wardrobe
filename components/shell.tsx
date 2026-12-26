"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { configured } from "@/lib/supabase";
import { useClosetState } from "./closet";
import { SignIn } from "./sign-in";

const TABS = [
  { href: "/", label: "Clothes", also: "/items", icon: "M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0Z" },
  { href: "/wardrobes", label: "Wardrobes", icon: "M5 3h14v17H5zM12 3v17M9.500 11v2M14.500 11v2M7 20v1.500M17 20v1.500" },
  { href: "/add", label: "Add", icon: "M12 5v14M5 12h14" },
  { href: "/outfits", label: "Outfits", icon: "M10 7a2 2 0 1 1 2.800 1.800c-.5.2-.8.600-.8 1.200v1l8 5.500H4L12 11" },
  { href: "/account", label: "Account", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20.500a7.500 7.500 0 0 1 15 0" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { user, closet, error, retry } = useClosetState();

  if (!configured) {
    return (
      <main className="welcome">
        <h1>Wardrobe</h1>
        <p>The app is running, but it is not connected to Supabase yet. Follow the setup steps in the README file of the code repository.</p>
      </main>
    );
  }
  if (user === null) return <SignIn />;
  if (!closet) {
    return (
      <main className="welcome">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button onClick={retry}>Try again</button>
          </>
        ) : (
          <p className="quiet" role="status">Opening your wardrobe…</p>
        )}
      </main>
    );
  }
  return (
    <>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {children}
      </main>
      <nav className="tabs" aria-label="Main">
        <ul>
          {TABS.map((tab) => {
            const here = tab.href === "/"
              ? path === "/" || path.startsWith(tab.also!)
              : path.startsWith(tab.href);
            return (
              <li key={tab.href}>
                <Link href={tab.href} aria-current={here ? "page" : undefined}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={tab.icon} /></svg>
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
