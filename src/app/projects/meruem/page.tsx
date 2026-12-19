import ProjectDetailPage from "@/components/ProjectDetailPage";
import { getProjectBySlug } from "@/data/portfolioProjects";

export default function MeruemPage() {
  const project = getProjectBySlug("meruem");

  if (!project) {
    return null;
  }

  return <ProjectDetailPage project={project} />;
}
