import { currentSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function MyTaskDetailPage({params}:{params:Promise<{id:string}>}) {
  const session = await currentSession();
  if (!session) redirect("/login");
  if (session.role !== "member") redirect("/");
  redirect("/my-tasks?task=" + encodeURIComponent((await params).id));
}
