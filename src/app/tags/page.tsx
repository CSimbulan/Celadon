import type { Metadata } from "next";
import { AppShell, PageTitle } from "@/client/components/AppShell";
import { TagsManager } from "@/client/components/TagsManager";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Tags" };

/** /tags: the tags notes can carry, to add, rename, recolor or delete. */
export default async function TagsPage() {
  const user = await requireUser("/tags");
  return (
    <AppShell user={user}>
      <div className="max-w-2xl">
        <PageTitle title="Tags" subtitle="Tags you can put on notes. Each note can have several." />
        <TagsManager />
      </div>
    </AppShell>
  );
}
