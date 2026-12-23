import ProjectDetailPage from "@/components/ProjectDetailPage";
import { getProjectBySlug } from "@/data/portfolioProjects";

export default function GungiPage() {
  const project = getProjectBySlug("gungi");

  if (!project) {
    return null;
  }

  return <ProjectDetailPage project={project} />;
}
