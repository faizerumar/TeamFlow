
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import bcrypt from "bcryptjs";

async function main() {
  const name = process.env.INITIAL_OWNER_NAME?.trim();
  const email = process.env.INITIAL_OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_OWNER_PASSWORD;

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing.");
  }

  if (!name || !email || !password) {
    throw new Error("Owner name, email and password are required.");
  }

  if (Buffer.byteLength(password, "utf8") < 12) {
    throw new Error("Password must contain at least 12 bytes.");
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Password must not exceed 72 UTF-8 bytes.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please provide a valid email address.");
  }

  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });

  const prisma = new PrismaClient({ adapter });

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        throw new Error(
          "An account with this email already exists."
        );
      }

      const projectCount = await tx.project.count();

      const unassignedProjectCount = await tx.project.count({
        where: { workspaceId: null },
      });

      if (projectCount !== unassignedProjectCount) {
        throw new Error(
          "Some projects are already assigned to workspaces. " +
          "Stopping to avoid changing existing workspace assignments."
        );
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const owner = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
      });

      const workspace = await tx.workspace.create({
        data: {
          name: "TeamFlow",
          createdById: owner.id,
        },
      });

      await tx.workspaceMember.create({
        data: {
          userId: owner.id,
          workspaceId: workspace.id,
          role: "OWNER",
        },
      });

      const assignment = await tx.project.updateMany({
        where: {
          workspaceId: null,
        },
        data: {
          workspaceId: workspace.id,
        },
      });

      if (assignment.count !== projectCount) {
        throw new Error(
          "Not all existing projects were assigned. Transaction cancelled."
        );
      }

      const remainingUnassigned = await tx.project.count({
        where: { workspaceId: null },
      });

      if (remainingUnassigned !== 0) {
        throw new Error(
          "Some projects remain unassigned. Transaction cancelled."
        );
      }

      return {
        ownerId: owner.id,
        workspaceId: workspace.id,
        email: owner.email,
        projectCount: assignment.count,
      };
    });

    console.log("\nInitial workspace created successfully!");
    console.log("----------------------------------------");
    console.log("Owner ID:", result.ownerId);
    console.log("Owner email:", result.email);
    console.log("Workspace ID:", result.workspaceId);
    console.log("Workspace name: TeamFlow");
    console.log("Owner role: OWNER");
    console.log("Projects assigned:", result.projectCount);
    console.log("----------------------------------------");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("\nSetup failed:", error.message);
  process.exitCode = 1;
});
