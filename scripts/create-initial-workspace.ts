
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing.");
  }

  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });

  const prisma = new PrismaClient({ adapter });

  try {
    const [users, workspaces, memberships, projects, tasks] =
      await Promise.all([
        prisma.user.count(),
        prisma.workspace.count(),
        prisma.workspaceMember.count(),
        prisma.project.count(),
        prisma.task.count(),
      ]);

    const unassignedProjects = await prisma.project.count({
      where: {
        workspaceId: -1,
      },
    });

    console.log("\nTeamFlow Workspace Verification");
    console.log("--------------------------------");
    console.log("Users:", users);
    console.log("Workspaces:", workspaces);
    console.log("Workspace memberships:", memberships);
    console.log("Projects:", projects);
    console.log("Tasks:", tasks);
    console.log("Unassigned projects:", unassignedProjects);
    console.log("--------------------------------");

    if (
      users < 1 ||
      workspaces < 1 ||
      memberships < 1 ||
      unassignedProjects !== 0
    ) {
      throw new Error("Workspace verification failed.");
    }

    console.log("Workspace verification successful!");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("\nVerification failed:", error.message);
  process.exitCode = 1;
});
