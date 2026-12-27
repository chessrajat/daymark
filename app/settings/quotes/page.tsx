import { QuoteSettings } from "@/components/settings/quote-settings";
import { WorkspaceFrame } from "@/components/workspace/workspace-frame";
import { authenticated } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function QuotesPage() {
  if (!(await authenticated())) redirect("/login");
  return (
    <WorkspaceFrame section="settings">
      <QuoteSettings />
    </WorkspaceFrame>
  );
}
