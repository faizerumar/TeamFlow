
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import ProjectDetailsClient from "./ProjectDetailsClient";

export const instant = false;

type ProjectDetailsPageProps = {
  params: Promise<{
    projectId: string;
  }>;
};

export default async function ProjectDetailsPage({
  params,
}: ProjectDetailsPageProps) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const { projectId } = await params;
  const id = Number(projectId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    redirect("/lesson2");
  }

  return <ProjectDetailsClient projectId={id} />;
}
