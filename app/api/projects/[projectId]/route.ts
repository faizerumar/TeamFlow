
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

// Verify the authenticated user's workspace membership.
async function getUserWorkspace() {
  const session = await auth();

  if (!session?.user?.id) {
    return {
      error: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
      workspaceId: null,
    };
  }

  const userId = Number(session.user.id);

  if (!Number.isInteger(userId) || userId <= 0) {
    return {
      error: NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      ),
      workspaceId: null,
    };
  }

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId },
    select: { workspaceId: true },
  });

  if (!membership) {
    return {
      error: NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      ),
      workspaceId: null,
    };
  }

  return {
    error: null,
    workspaceId: membership.workspaceId,
  };
}

// PATCH: Rename a project within the user's workspace.
export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    const access = await getUserWorkspace();

    if (access.error) {
      return access.error;
    }

    const { projectId } = await params;
    const id = Number(projectId);

    if (!Number.isInteger(id) || id <= 0) {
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

    const existingProject = await prisma.project.findFirst({
      where: {
        id,
        workspaceId: access.workspaceId!,
      },
    });

    if (!existingProject) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    const updatedProject = await prisma.project.update({
      where: {
        id,
      },
      data: {
        name,
      },
    });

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
    const access = await getUserWorkspace();

    if (access.error) {
      return access.error;
    }

    const { projectId } = await params;
    const id = Number(projectId);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid project ID." },
        { status: 400 }
      );
    }

    const existingProject = await prisma.project.findFirst({
      where: {
        id,
        workspaceId: access.workspaceId!,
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

    if (existingProject._count.tasks > 0) {
      return NextResponse.json(
        {
          error:
            "This project cannot be deleted because it still contains tasks. Delete its tasks first.",
        },
        { status: 409 }
      );
    }

    await prisma.project.delete({
      where: {
        id,
      },
    });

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
