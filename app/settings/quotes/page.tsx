import Link from "next/link";
import { ArrowLeft, Quote } from "lucide-react";
import { QuoteSettings } from "@/components/settings/quote-settings";
import { WorkspaceTopbar } from "@/components/workspace/topbar";
import { authenticated } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function QuotesPage() {
  if (!(await authenticated())) redirect("/login");
  return (
    <div className="shell settings-shell">
      <aside className="sidebar settings-sidebar" aria-label="Settings sidebar">
        <Link href="/" className="settings-back"><ArrowLeft size={16} aria-hidden="true" /> Workspace</Link>
        <h2>Settings</h2>
        <nav aria-label="Settings">
          <Link href="/settings/quotes" className="nav-link active" aria-current="page">
            <Quote size={18} aria-hidden="true" /> Quotes
          </Link>
        </nav>
      </aside>
      <main>
        <WorkspaceTopbar section="settings" />
        <QuoteSettings />
      </main>
    </div>
  );
}
