
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";
import { createActivity } from "@/lib/activity";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

// PATCH: Rename a project within the active workspace.
export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      );
    }

    const userId = Number(session.user.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      );
    }

    const membership =
      await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    const { projectId } = await params;
    const id = Number(projectId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid project ID." },
        { status: 400 }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      !("name" in body) ||
      typeof body.name !== "string"
    ) {
      return NextResponse.json(
        { error: "A valid project name is required." },
        { status: 400 }
      );
    }

    const name = body.name.trim();

    if (name.length < 3 || name.length > 50) {
      return NextResponse.json(
        {
          error: "Project name must be between 3 and 50 characters.",
        },
        { status: 400 }
      );
    }

    const updatedProject = await prisma.$transaction(async (tx) => {
      const existingProject = await tx.project.findFirst({
        where: {
          id,
          workspaceId: membership.workspaceId,
        },
      });

      if (!existingProject) {
        return null;
      }

      if (existingProject.name === name) {
        return existingProject;
      }

      const updateResult = await tx.project.updateMany({
        where: {
          id,
          workspaceId: membership.workspaceId,
          name: existingProject.name,
        },
        data: {
          name,
        },
      });

      if (updateResult.count === 0) {
        return null;
      }

      const updated = await tx.project.findFirst({
        where: {
          id,
          workspaceId: membership.workspaceId,
        },
      });

      if (!updated) {
        return null;
      }

      await createActivity(tx, {
        workspaceId: membership.workspaceId,
        actorId: userId,
        actorName: session.user.name?.trim() || "Unknown user",
        actorEmail:
          session.user.email?.trim().toLowerCase() || "unknown",
        action: "PROJECT_RENAMED",
        description: `Renamed project "${existingProject.name}" to "${updated.name}".`,
        metadata: {
          projectId: updated.id,
          oldName: existingProject.name,
          newName: updated.name,
        },
      });

      return updated;
    });

    if (!updatedProject) {
      return NextResponse.json(
        { error: "Project not found or could not be updated." },
        { status: 404 }
      );
    }

    return NextResponse.json(updatedProject);
  } catch (error) {
    console.error("Failed to update project:", error);

    return NextResponse.json(
      { error: "Unable to update project." },
      { status: 500 }
    );
  }
}

// DELETE: Delete a project only when it has no tasks.
export async function DELETE(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      );
    }

    const userId = Number(session.user.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      );
    }

    const membership =
      await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    const { projectId } = await params;
    const id = Number(projectId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid project ID." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const existingProject = await tx.project.findFirst({
        where: {
          id,
          workspaceId: membership.workspaceId,
        },
        include: {
          _count: {
            select: { tasks: true },
          },
        },
      });

      if (!existingProject) {
        return "NOT_FOUND" as const;
      }

      if (existingProject._count.tasks > 0) {
        return "HAS_TASKS" as const;
      }

      const deleteResult = await tx.project.deleteMany({
        where: {
          id,
          workspaceId: membership.workspaceId,
          tasks: {
            none: {},
          },
        },
      });

      if (deleteResult.count === 0) {
        return "DELETE_FAILED" as const;
      }

      await createActivity(tx, {
        workspaceId: membership.workspaceId,
        actorId: userId,
        actorName: session.user.name?.trim() || "Unknown user",
        actorEmail:
          session.user.email?.trim().toLowerCase() || "unknown",
        action: "PROJECT_DELETED",
        description: `Deleted project "${existingProject.name}".`,
        metadata: {
          projectId: existingProject.id,
          projectName: existingProject.name,
        },
      });

      return "DELETED" as const;
    });

    if (result === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    if (result === "HAS_TASKS") {
      return NextResponse.json(
        {
          error:
            "This project cannot be deleted because it still contains tasks. Delete its tasks first.",
        },
        { status: 409 }
      );
    }

    if (result === "DELETE_FAILED") {
      return NextResponse.json(
        {
          error:
            "The project could not be deleted. It may have changed or received tasks. Please try again.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message: "Project deleted successfully.",
    });
  } catch (error) {
    console.error("Failed to delete project:", error);

    return NextResponse.json(
      { error: "Unable to delete project." },
      { status: 500 }
    );
  }
}
