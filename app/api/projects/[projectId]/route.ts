
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";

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
    // 1. Authenticate the user.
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

    // 2. Resolve the active workspace.
    const membership =
      await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    // 3. Validate the project ID.
    const { projectId } = await params;
    const id = Number(projectId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid project ID." },
        { status: 400 }
      );
    }

    // 4. Read and validate the request body.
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

    // 5. Update only a project in the active workspace.
    const updateResult = await prisma.project.updateMany({
      where: {
        id,
        workspaceId: membership.workspaceId,
      },
      data: {
        name,
      },
    });

    if (updateResult.count === 0) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    // 6. Retrieve the updated project.
    const updatedProject = await prisma.project.findFirst({
      where: {
        id,
        workspaceId: membership.workspaceId,
      },
    });

    if (!updatedProject) {
      return NextResponse.json(
        { error: "Project not found." },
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
    // 1. Authenticate the user.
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

    // 2. Resolve the active workspace.
    const membership =
      await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    // 3. Validate the project ID.
    const { projectId } = await params;
    const id = Number(projectId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid project ID." },
        { status: 400 }
      );
    }

    // 4. Find the project inside the active workspace.
    const existingProject = await prisma.project.findFirst({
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
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    // 5. Prevent deleting projects that contain tasks.
    if (existingProject._count.tasks > 0) {
      return NextResponse.json(
        {
          error:
            "This project cannot be deleted because it still contains tasks. Delete its tasks first.",
        },
        { status: 409 }
      );
    }

    // 6. Delete only if the project still belongs to
    // the active workspace and still has no tasks.
    const deleteResult = await prisma.project.deleteMany({
      where: {
        id,
        workspaceId: membership.workspaceId,
        tasks: {
          none: {},
        },
      },
    });

    if (deleteResult.count === 0) {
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
