import { Button } from "@/components/ui/button";
import type { Project, Task } from "@/lib/types";
import { ArrowRight, ChevronRight, Folder, Plus, Sun } from "lucide-react";
import Link from "next/link";
import { OverviewQuote } from "./overview-quote";

const dateLabel = new Intl.DateTimeFormat("en", {
  weekday: "long",
  month: "long",
  day: "numeric",
});

function ProjectLinks({ projects, counts }: { projects: Project[]; counts: Map<string, number> }) {
  return (
    <ul className="welcome-project-list">
      {projects.map((project) => (
        <li key={project.id}>
          <Link href={`/projects/${project.id}`}>
            <Folder size={17} aria-hidden="true" />
            <span>{project.name}</span>
            <small>{counts.get(project.id) || 0} open</small>
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Overview({ projects, tasks, today, day, setModal }: {
  projects: Project[];
  tasks: Task[];
  today: Task[];
  day: string;
  setModal: (value: string) => void;
}) {
  const pending = today.filter((task) => task.status !== "Completed" && task.status !== "Dropped").length;
  const counts = new Map<string, number>();
  for (const task of tasks) {
    if (task.status !== "Completed" && task.status !== "Dropped")
      counts.set(task.project_id, (counts.get(task.project_id) || 0) + 1);
  }
  const hasProjects = projects.length > 0;

  return (
    <div className="welcome-overview">
      <section className="welcome-hero" aria-labelledby="overview-welcome">
        <div className="welcome-message">
          {day && <time className="welcome-date" dateTime={day}>{dateLabel.format(new Date(day + "T00:00:00"))}</time>}
          <h1 id="overview-welcome">
            <span>Welcome back</span>
            <span className="mobile-focus">{pending ? pending + (pending === 1 ? " task left" : " tasks left") : "Your day is clear"}</span>
          </h1>
          <p className="desktop-focus">
            {pending === 1 ? "You have one task left in My Day."
              : pending > 1 ? `You have ${pending} tasks left in My Day.`
              : "No pending tasks in My Day."}
          </p>
          <div className="welcome-actions">
            <Button asChild>
              <Link href="/my-day"><Sun size={17} aria-hidden="true" /> Open My Day <ArrowRight size={16} aria-hidden="true" /></Link>
            </Button>
            {hasProjects && <Button variant="ghost" onClick={() => setModal("task")}>
              <Plus size={17} aria-hidden="true" /> New task
            </Button>}
          </div>
        </div>
      </section>
      <section className="welcome-projects" aria-labelledby="overview-projects">
        <div className="welcome-project-heading">
          <h2 id="overview-projects">Your projects</h2>
          <Button size="sm" variant="outline" onClick={() => setModal("project")}>
            <Plus size={15} aria-hidden="true" /> New project
          </Button>
        </div>
        {hasProjects ? <ProjectLinks counts={counts} projects={projects.slice(0, 4)} /> :
          <p className="welcome-project-empty">No projects yet.</p>}
        {projects.length > 4 && (
          <details className="welcome-more-projects">
            <summary>More projects</summary>
            <ProjectLinks counts={counts} projects={projects.slice(4)} />
          </details>
        )}
      </section>
      <OverviewQuote />
    </div>
  );
}
