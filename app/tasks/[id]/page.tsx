import { authenticated } from "@/lib/auth";
import { redirect } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await authenticated())) redirect("/login");
  const { id } = await params;
  redirect("/?task=" + encodeURIComponent(id));
}
