import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "./Logo";

/**
 * The centered card the signed-out pages share (sign in, create account, passwords, confirming
 * an email): the logo, a heading and a line under it, then the page's content.
 */
export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <div className="border-border bg-surface relative w-full max-w-sm overflow-hidden rounded-2xl border p-6 shadow-sm sm:p-8">
        <div
          className="from-brand via-celadon-blue to-gold absolute inset-x-0 top-0 h-1.5 bg-linear-to-r"
          aria-hidden
        />
        <div className="flex flex-col gap-6">
          <div className="flex flex-col items-center gap-2 text-center">
            <Link href="/" aria-label="Celadon home">
              <LogoMark size={56} />
            </Link>
            <h1 className="text-brand-text text-2xl font-bold">{title}</h1>
            {subtitle && <p className="text-muted text-sm">{subtitle}</p>}
          </div>
          {children}
          {/* Small and last on every signed-out page (Google's consent screen links here too). */}
          <nav className="text-muted flex justify-center gap-4 text-xs" aria-label="Legal">
            <Link href="/privacy" className="hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms of Use
            </Link>
          </nav>
        </div>
      </div>
    </main>
  );
}

/** A small centered row of links under a form, e.g. "Forgot Password?" and "Create Account". */
export function AuthLinks({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm">{children}</div>;
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-blue-text font-medium hover:underline">
      {children}
    </Link>
  );
}
