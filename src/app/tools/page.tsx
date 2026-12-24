import type { Metadata } from "next";
import Link from "next/link";
import { AppShell, PageTitle } from "@/client/components/AppShell";
import { toolsHelp } from "@/client/help/tools";
import { TOOLS } from "@/lib/tools";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Tools" };

/** /tools: every tool. A placeholder until there are more of them. */
export default async function ToolsPage() {
  const user = await requireUser("/tools");
  return (
    <AppShell user={user} path="/tools">
      <PageTitle
        title="Tools"
        help={toolsHelp}
        subtitle="Smaller pages for things you don't need every day. More tools are coming."
      />
      <ul className="flex flex-wrap gap-3">
        {TOOLS.map((tool) => (
          <li key={tool.href} className="w-full sm:w-72">
            <Link
              href={tool.href}
              className="border-border bg-surface hover:bg-highlight flex h-full flex-col gap-1 rounded-xl border p-4"
            >
              <span className="font-semibold">{tool.label}</span>
              <span className="text-muted text-sm">{tool.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}
