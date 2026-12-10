import { authenticated } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function SettingsIndex() {
  if (!(await authenticated())) redirect("/login");
  redirect("/settings/quotes");
}
