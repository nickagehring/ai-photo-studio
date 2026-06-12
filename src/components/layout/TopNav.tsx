"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

function NavLink({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "shrink-0 rounded border px-2.5 py-1 text-sm",
        active
          ? "border-2 border-[var(--wire-active-border)] bg-[var(--wire-active-bg)] text-[var(--wire-accent-text)]"
          : "border border-[var(--wire-border)] bg-background text-foreground hover:bg-[var(--wire-muted)]"
      )}
    >
      {label}
    </Link>
  );
}

export function TopNav() {
  return (
    <header className="relative z-[60] grid shrink-0 grid-cols-3 items-center gap-2 border-b border-[var(--wire-border)] bg-background px-3 py-2">
      <div className="flex items-center gap-2 justify-self-start">
        <NavLink href="http://localhost:3000/" label="Home" />
        <NavLink href="/" label="Photo Studio" active />
      </div>
      <div className="justify-self-center text-xs text-muted-foreground">
        AI Photo Studio
      </div>
      <div className="justify-self-end text-xs text-muted-foreground">
        Editor shell
      </div>
    </header>
  );
}
