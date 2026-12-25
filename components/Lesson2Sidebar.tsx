
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { label: "Dashboard", href: "/lesson2", icon: "⌂" },
  { label: "Projects", href: "/lesson2#projects", icon: "▦" },
  { label: "Team Members", href: "/lesson2/workspace#members", icon: "♧" },
  { label: "Invitations", href: "/lesson2/workspace#invitations", icon: "✉" },
];

export default function Lesson2Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [currentHash, setCurrentHash] = useState("");

  useEffect(() => {
    function updateHash() {
      setCurrentHash(window.location.hash);
    }

    updateHash();

    window.addEventListener("hashchange", updateHash);
    window.addEventListener("popstate", updateHash);

    return () => {
      window.removeEventListener("hashchange", updateHash);
      window.removeEventListener("popstate", updateHash);
    };
  }, [pathname]);

  function isActive(label: string) {
    if (label === "Dashboard") {
      return pathname === "/lesson2" && currentHash !== "#projects";
    }

    if (label === "Projects") {
      return pathname === "/lesson2" && currentHash === "#projects";
    }

    if (label === "Team Members") {
      return (
        pathname === "/lesson2/workspace" &&
        currentHash !== "#invitations"
      );
    }

    if (label === "Invitations") {
      return (
        pathname === "/lesson2/workspace" &&
        currentHash === "#invitations"
      );
    }

    return false;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={mobileOpen}
        className="fixed left-4 top-4 z-50 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xl text-[var(--foreground)] shadow-lg lg:hidden"
      >
        {mobileOpen ? "×" : "☰"}
      </button>

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-transform duration-300 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-20 items-center gap-3 border-b border-[var(--border)] px-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#701c35] text-xl font-bold text-white shadow-md">
            T
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)]">
              TeamFlow
            </h1>
            <p className="text-xs text-[var(--muted)]">
              Workspace Management
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-2 overflow-y-auto px-4 py-6">
          <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-widest text-[var(--muted)]">
            Main Menu
          </p>

          {navigation.map((item) => {
            const active = isActive(item.label);

            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => {
                  setMobileOpen(false);
                  setCurrentHash(
                    new URL(item.href, window.location.origin).hash
                  );
                }}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors duration-200 ${
                  active
                    ? "bg-[#701c35] text-white shadow-md"
                    : "text-[var(--muted)] hover:bg-[#ead0d9] hover:text-[#701c35] dark:hover:bg-[#701c35]/40 dark:hover:text-white"
                }`}
              >
                <span className="w-6 text-center text-lg">
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] p-5">
          <p className="text-xs text-[var(--muted)]">
            TeamFlow Workspace
          </p>
          <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">
            Manage your team efficiently
          </p>
        </div>
      </aside>
    </>
  );
}
