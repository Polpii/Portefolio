import ProjectDetailPage from "@/components/ProjectDetailPage";
import { getProjectBySlug } from "@/data/portfolioProjects";

export default function AdiePage() {
  const project = getProjectBySlug("adie");

  if (!project) {
    return null;
  }

  return <ProjectDetailPage project={project} />;
}
