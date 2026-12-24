import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppShell, PageTitle } from "@/client/components/AppShell";
import { DeleteUserSection, NameForm, SavePasswordForm } from "@/client/components/AuthForms";
import { ThemePicker } from "@/client/components/ThemePicker";
import { Alert } from "@/client/components/ui";
import { settingsHelp } from "@/client/help/profile";
import { requireUser } from "@/server/auth/session";
import { connectDb } from "@/server/db/connect";
import { UserModel, isEmailVerified, type UserDoc } from "@/server/db/models";
import { contactEmail } from "@/server/env";

export const metadata: Metadata = { title: "Settings" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-border bg-surface mb-6 rounded-xl border p-4 sm:p-6">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** /settings: your name, the theme (this device), how you sign in, and your password. */
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const sessionUser = await requireUser("/settings");
  await connectDb();
  const user = await UserModel.findById(sessionUser.id).lean<UserDoc>();
  if (!user) return null;
  const { saved } = await searchParams;
  const methods = new Set(user.signInMethods ?? []);
  const hasPassword = !!user.passwordHash;
  const verified = isEmailVerified(user);
  const email = contactEmail();

  return (
    <AppShell user={sessionUser} path="/settings">
      <div className="max-w-2xl">
        <PageTitle title="Settings" help={settingsHelp} />

        <Section title="Profile">
          <p className="text-muted mb-4 text-sm">
            {user.email}
            {verified ? "" : " (not confirmed yet)"}
          </p>
          <NameForm name={user.name ?? ""} />
        </Section>

        <Section title="Theme">
          <ThemePicker />
        </Section>

        <Section title="Sign-In Methods">
          <ul className="mb-4 flex flex-col gap-1 text-sm">
            <li>Google: {methods.has("google") ? "used to sign in" : "not used yet"}</li>
            <li>Email and password: {hasPassword ? "set" : "no password yet"}</li>
          </ul>
          <p className="text-muted text-sm">
            Google signs in to this account when its email is {user.email}.
          </p>
        </Section>

        <Section title={hasPassword ? "Change Password" : "Set Password"}>
          {saved === "password" && (
            <Alert tone="success" className="mb-4">
              Password saved. You&apos;re signed out on your other devices.
            </Alert>
          )}
          {!hasPassword && !verified ? (
            <p className="text-muted text-sm">Confirm your email first, then set a password.</p>
          ) : (
            <SavePasswordForm hasPassword={hasPassword} />
          )}
        </Section>

        <Section title="Your Data">
          <p className="text-muted text-sm">
            To ask what we store about you, write to{" "}
            <a href={`mailto:${email}`} className="underline hover:decoration-2">
              {email}
            </a>
            . See the{" "}
            <Link href="/privacy" className="underline hover:decoration-2">
              Privacy Policy
            </Link>
            .
          </p>
        </Section>

        <Section title="Delete Account">
          <DeleteUserSection email={user.email} />
        </Section>
      </div>
    </AppShell>
  );
}
