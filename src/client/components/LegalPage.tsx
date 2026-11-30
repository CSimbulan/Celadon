import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "./Logo";

/** The layout of /privacy and /terms: readable signed out, with a link home. */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <Link href="/" className="mb-8 inline-flex items-center gap-2 font-semibold">
        <LogoMark size={28} />
        Celadon
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="text-muted mt-1 mb-6 text-sm">Last updated {updated}</p>
      <div className="flex flex-col gap-3 leading-relaxed [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </div>
    </main>
  );
}

export function LegalHeading({ children }: { children: ReactNode }) {
  return <h2 className="mt-6 text-xl font-semibold">{children}</h2>;
}
