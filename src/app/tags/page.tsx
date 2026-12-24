import type { Metadata } from "next";
import { AppShell, PageTitle } from "@/client/components/AppShell";
import { TagsManager } from "@/client/components/TagsManager";
import { tagsHelp } from "@/client/help/profile";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Tags" };

/** /tags: the tags notes can carry, to add, rename, recolor or delete. */
export default async function TagsPage() {
  const user = await requireUser("/tags");
  return (
    <AppShell user={user} path="/tags">
      <div className="max-w-2xl">
        <PageTitle
          title="Tags"
          help={tagsHelp}
          subtitle="Tags you can put on notes. Each note can have several."
        />
        <TagsManager />
      </div>
    </AppShell>
  );
}
