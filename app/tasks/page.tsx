import { redirect } from "next/navigation";
import { z } from "zod";

export default async function RetiredTasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") query.set(key, value);
  }
  if ([params.member, params.team].some((id) => z.uuid().safeParse(id).success)) {
    redirect(`/teams?${query}`);
  }
  const project = z.uuid().safeParse(params.project);
  if (project.success) {
    const module = z.uuid().safeParse(params.module);
    const suffix = module.success ? `/modules/${module.data}` : params.module === "none" ? "/modules/unfiled" : "";
    redirect(`/projects/${project.data}${suffix}`);
  }
  redirect("/");
}
