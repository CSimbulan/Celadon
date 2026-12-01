"use client"; // Error boundaries must be Client Components.

import Link from "next/link";
import { useEffect } from "react";
import { AuthCard } from "@/client/components/AuthCard";
import { button } from "@/client/components/ui";
import { HOME_PATH } from "@/lib/return-path";

/** An unexpected error on any page, in the theme instead of the browser's plain white page. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <AuthCard title="Something Went Wrong" subtitle="Sorry, this page couldn't load.">
      <button type="button" className={button.brand} onClick={() => retry()}>
        Try Again
      </button>
      <Link href={HOME_PATH} className={button.neutral}>
        Go to Celadon
      </Link>
    </AuthCard>
  );
}
