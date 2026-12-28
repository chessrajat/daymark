import { authenticated } from "@/lib/auth";
import { redirect } from "next/navigation";
import { WorkspaceFrame } from "@/components/workspace/workspace-frame";
import "./habits.css";

export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!(await authenticated())) redirect("/login");
  return <WorkspaceFrame section="habits">{children}</WorkspaceFrame>;
}
