import ProjectDetailPage from "@/components/ProjectDetailPage";
import { getProjectBySlug } from "@/data/portfolioProjects";

export default function DtrPage() {
  const project = getProjectBySlug("dtr");

  if (!project) {
    return null;
  }

  return <ProjectDetailPage project={project} />;
}
