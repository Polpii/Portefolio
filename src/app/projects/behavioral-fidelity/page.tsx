import ProjectDetailPage from "@/components/ProjectDetailPage";
import { getProjectBySlug } from "@/data/portfolioProjects";

export default function BehavioralFidelityPage() {
  const project = getProjectBySlug("behavioral-fidelity");

  if (!project) {
    return null;
  }

  return <ProjectDetailPage project={project} />;
}
