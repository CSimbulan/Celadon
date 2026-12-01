import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/client/components/AuthCard";
import { button } from "@/client/components/ui";
import { HOME_PATH } from "@/lib/return-path";

export const metadata: Metadata = { title: "Page Not Found" };

/** Any unknown address. (Next's built-in 404 page is always white, outside the theme.) */
export default function NotFound() {
  return (
    <AuthCard title="Page Not Found" subtitle="That page doesn't exist, or it has moved.">
      <Link href={HOME_PATH} className={button.brand}>
        Go to Celadon
      </Link>
    </AuthCard>
  );
}
